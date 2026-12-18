from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError 
from .models import User,Address
import re
import cloudinary.utils
from PIL import Image,UnidentifiedImageError

from django.conf import settings
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect

from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.views import TokenRefreshView

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.exceptions import AuthenticationFailed
from .services.password_reset_service import PasswordResetToken
from .authentication import validate_reset_token


class UserSerializer(serializers.ModelSerializer):

    password = serializers.CharField(write_only=True,validators=[validate_password],
                                     required=True,
                                     error_messages={
                                        "required": "Password is required.",
                                        "blank": "Password cannot be empty."
                                    })
    confirm_password = serializers.CharField(write_only=True,required=True)

    phone = serializers.CharField(
        required=True,
        allow_blank=False
    )

    class Meta:
        model = User
        fields =["first_name","last_name","email","password","confirm_password","phone"]

    def to_internal_value(self, data):

        if isinstance(data,dict):
            incoming_fields = data.keys()
            permitted_fields = self.fields.keys()

            extra_fields = incoming_fields - permitted_fields
            if extra_fields:
                raise serializers.ValidationError({
                    "non_field_errors": [
                        f"Unexpected fields in request: {', '.join(extra_fields)}"
                    ]
                })
        return super().to_internal_value(data)

    def validate_first_name(self,value):
        value = value.strip()
        
        if not value or len(value) < 3:
            raise serializers.ValidationError("First name must be at least 3 characters.")
        
        if not re.match(r'^[a-zA-Z]+$', value):
            raise serializers.ValidationError("First name must contain only English letters.")
        
        return value

    def validate_phone(self,value):
         value = value.strip()
         if not re.fullmatch(r"[6-9]\d{9}", value):
            raise serializers.ValidationError(
                "Enter a valid 10-digit Indian mobile number."
            )
         return value

    def validate_email(self, value):
        email = value.strip().lower()
        if not re.match(r'^[a-zA-Z0-9._%+-]{3,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            raise serializers.ValidationError("Enter a valid email address.")
        return email

    def validate(self,attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password":"passwords do not match"})
        return attrs

    def create(self,validated_data):
        validated_data.pop("confirm_password")
        return User.objects.create_user(**validated_data)


class VerifyOTPSerializer(serializers.Serializer):

    email = serializers.EmailField(required=True)

    otp = serializers.CharField(
        required=True,
        min_length=6,
        max_length=6,
        error_messages={
            "required": "OTP is required.",
            "blank": "OTP cannot be empty.",
            "min_length": "OTP must contain exactly 6 digits.",
            "max_length": "OTP must contain exactly 6 digits."
        }
    )

    def validate_otp(self, value):
        if not value.isdigit():
            raise serializers.ValidationError(
                "OTP must contain only digits."
            )

        return value


class ResendOTPSerializer(serializers.Serializer):

    email = serializers.EmailField(
        required=True,
        error_messages={
            "required": "Email is required.",
            "blank": "Email cannot be empty.",
            "invalid": "Enter a valid email address."
        }
    )




class LoginSerializer(serializers.Serializer):

    email = serializers.EmailField(
        required=True,
        error_messages={
            "required": "Email is required.",
            "blank": "Email cannot be empty.",
            "invalid": "Enter a valid email address."
        }
    )

    password = serializers.CharField(
        required=True,
        write_only=True,
        error_messages={
            "required": "Password is required.",
            "blank": "Password cannot be empty."
        }
    )

    def to_internal_value(self, data):

        if isinstance(data, dict):
            incoming_fields = data.keys()
            permitted_fields = self.fields.keys()

            extra_fields = incoming_fields - permitted_fields

            if extra_fields:
                raise serializers.ValidationError({
                    "non_field_errors": [
                        f"Unexpected fields in request: {', '.join(extra_fields)}"
                    ]
                })

        return super().to_internal_value(data)


class UserProfileSerializer(serializers.ModelSerializer):

    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "phone",
            "role",
            "avatar_url",
            "is_email_verified",
            "is_profile_completed",
        ]
        read_only_fields = fields

    def get_avatar_url(self, obj):

        if not obj.avatar_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.avatar_public_id,
            secure=True
        )[0]


class UpdateProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = [
            "first_name",
            "last_name",
            "phone",
        ]

    def to_internal_value(self, data):

        if isinstance(data, dict):
            incoming_fields = set(data.keys())
            permitted_fields = set(self.fields.keys())

            extra_fields = incoming_fields - permitted_fields

            if extra_fields:
                raise serializers.ValidationError({
                    "non_field_errors": [
                        f"Unexpected fields in request: {', '.join(extra_fields)}"
                    ]
                })

        return super().to_internal_value(data)

    def validate_first_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "First name cannot be empty."
            )

        return value

    def validate_last_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Last name cannot be empty."
            )

        return value

    def validate_phone(self, value):
        value = value.strip()

        if not re.fullmatch(r"[6-9]\d{9}", value):
            raise serializers.ValidationError(
                "Enter a valid 10-digit Indian mobile number."
            )

        return value



class CustomTokenRefreshSerializer(TokenRefreshSerializer):

    def validate(self, attrs):

        refresh = RefreshToken(attrs["refresh"])
        user_id = refresh.payload.get("user_id")

        user = User.objects.filter(id=user_id).first()

        if not user or not user.is_active:
            raise AuthenticationFailed(
                "User account is inactive or does not exist."
            )

        token_version = refresh.payload.get(
            "password_reset_version"
        )

        if token_version != user.password_reset_version:
            raise AuthenticationFailed(
                "Your session has expired. Please log in again."
            )

        return super().validate(attrs)


class ForgotPasswordSerializer(serializers.Serializer):

    email = serializers.EmailField(
        required=True,
        error_messages={
            "required": "Email is required.",
            "blank": "Email cannot be empty.",
            "invalid": "Enter a valid email address."
        }
    )


class ResetPasswordSerializer(serializers.Serializer):

    token = serializers.CharField(required=True)

    new_password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    confirm_password = serializers.CharField(
        write_only=True
    )

    def validate(self, attrs):

        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })

        token = attrs["token"]

        user,reset_version = validate_reset_token(token)

        attrs["user"] = user
        attrs["reset_version"] = reset_version

        return attrs


class ValidateResetPasswordTokenSerializer(serializers.Serializer):

    token = serializers.CharField(required=True)

    def validate(self, attrs):
        validate_reset_token(attrs["token"])

        return attrs


class AdminUserListSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = [
            "id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "is_active",
        ]
        read_only_fields = fields



class AvatarUploadSerializer(serializers.Serializer):

    avatar = serializers.ImageField(
        required=True,
        error_messages={
            "required": "Profile picture is required.",
            "invalid": "Upload a valid image file.",
            "empty": "Image file cannot be empty.",
        }
    )

    def validate_avatar(self, value):

        # Maximum file size: 5 MB
        max_size = 5 * 1024 * 1024

        if value.size > max_size:
            raise serializers.ValidationError(
                "Image size must not exceed 5 MB."
            )

        # Check actual image format
        try:
            image = Image.open(value)
            image.verify()

        except (UnidentifiedImageError, OSError, ValueError):
            raise serializers.ValidationError(
                "Upload a valid image file."
            )

        # Allow only JPG, PNG and WEBP
        allowed_formats = ["JPEG", "PNG", "WEBP"]

        if image.format not in allowed_formats:
            raise serializers.ValidationError(
                "Only JPG, JPEG, PNG and WEBP images are allowed."
            )

        value.seek(0)

        return value


class AddressSerializer(serializers.ModelSerializer):

    class Meta:
        model = Address
        fields = [
            "id",
            "address_type",
            "full_name",
            "phone",
            "address_line_1",
            "address_line_2",
            "landmark",
            "city",
            "state",
            "postal_code",
            "country",
            "is_default",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_default",
            "created_at",
            "updated_at",
        ]

    def validate_phone(self, value):
        value = value.strip()

        if not value.isdigit() or len(value) != 10:
            raise serializers.ValidationError(
                "Enter a valid 10-digit phone number."
            )

        if value[0] not in "6789":
            raise serializers.ValidationError(
                "Enter a valid Indian mobile number."
            )

        return value

    def validate_postal_code(self, value):
        value = value.strip()

        if not value.isdigit() or len(value) != 6:
            raise serializers.ValidationError(
                "Enter a valid 6-digit Indian PIN code."
            )

        return value

    def validate(self, attrs):
        text_fields = [
            "full_name",
            "address_line_1",
            "address_line_2",
            "landmark",
            "city",
            "state",
        ]

        for field in text_fields:
            if field in attrs and attrs[field]:
                attrs[field] = attrs[field].strip()

        return attrs



class ChangePasswordSerializer(serializers.Serializer):

    current_password = serializers.CharField(
        write_only=True,
        required=True
    )

    new_password = serializers.CharField(
        write_only=True,
        required=True
    )

    confirm_password = serializers.CharField(
        write_only=True,
        required=True
    )

    def validate(self, attrs):

        user = self.context["request"].user

        current_password = attrs["current_password"]
        new_password = attrs["new_password"]
        confirm_password = attrs["confirm_password"]

        # Check current password
        if not user.check_password(current_password):
            raise serializers.ValidationError({
                "current_password": "Current password is incorrect."
            })

        # Check whether the new password is different
        if current_password == new_password:
            raise serializers.ValidationError({
                "new_password": "New password must be different from the current password."
            })

        # Check password confirmation
        if new_password != confirm_password:
            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })

        # Apply Django password validators
        try:
            validate_password(new_password, user=user)

        except DjangoValidationError as exc:
            raise serializers.ValidationError({
                "new_password": exc.messages
            })

        return attrs



class ChangeEmailSerializer(serializers.Serializer):

    new_email = serializers.EmailField(required=True)

    def validate_new_email(self, value):

        value = value.strip().lower()

        user = self.context["request"].user

        # Check whether the new email is the current email.
        if value == user.email.lower():
            raise serializers.ValidationError(
                "This is already your current email address."
            )

        # Check whether another account already uses this email.
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "This email address is already registered."
            )

        return value


class VerifyChangeEmailSerializer(serializers.Serializer):

    otp = serializers.CharField(
        required=True,
        min_length=6,
        max_length=6
    )




class GoogleAuthenticationSerializer(serializers.Serializer):

    credential = serializers.CharField(
        required=True,
        write_only=True
    )

    def validate_credential(self, value):

        try:
            # Verify Google's ID token.
            token_data = id_token.verify_oauth2_token(
                value,
                google_requests.Request(),
                settings.GOOGLE_CLIENT_ID
            )

        except ValueError:
            raise serializers.ValidationError(
                "Invalid or expired Google authentication token."
            )

        # Check whether Google has verified the email.
        if token_data.get("email_verified") is not True:
            raise serializers.ValidationError(
                "Your Google email address is not verified."
            )

        google_id = token_data.get("sub")
        email = token_data.get("email")

        if not google_id or not email:
            raise serializers.ValidationError(
                "Required Google account information is missing."
            )

        return {
            "google_id": google_id,
            "email": email.strip().lower(),
            "first_name": token_data.get("given_name", ""),
            "last_name": token_data.get("family_name", ""),
            "email_verified": True,
        }



class ProfileCompletionSerializer(serializers.Serializer):

    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20)

    def validate_first_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError("First name is required.")

        return value

    def validate_last_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError("Last name is required.")

        return value

    def validate_phone(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError("Phone number is required.")

        if not value.isdigit() or len(value) != 10:
            raise serializers.ValidationError(
                "Enter a valid 10-digit phone number."
            )

        if value[0] not in "6789":
            raise serializers.ValidationError(
                "Enter a valid Indian phone number."
            )

        return value

