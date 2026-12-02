
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import PermissionDenied,AuthenticationFailed,ValidationError
from rest_framework_simplejwt.exceptions import TokenError
from .services.password_reset_service import PasswordResetToken
from .models import User


class CookieJWTAuthentication(JWTAuthentication):

    def authenticate(self, request):

        raw_token = request.COOKIES.get("access_token")

        if raw_token is None:
            return None

        self.enforce_csrf(request)

        validated_token = self.get_validated_token(raw_token)

        user = self.get_user(validated_token)

        
        token_version = validated_token.get(
            "password_reset_version"
        )

        if (
            token_version is None
            or token_version != user.password_reset_version
        ):
            raise AuthenticationFailed(
                "Your session has expired. Please log in again."
            )

        return user, validated_token

    def enforce_csrf(self, request):

        def dummy_get_response(request):
            return None

        check = CSRFCheck(dummy_get_response)

        django_request = request._request

        check.process_request(django_request)

        reason = check.process_view(
            django_request,
            None,
            (),
            {}
        )

        if reason:
            raise PermissionDenied(f"CSRF Failed: {reason}")



def validate_reset_token(token):

    try:
        token = PasswordResetToken(token)

        user_id = token["user_id"]
        reset_version = token["reset_version"]

        user = User.objects.get(
            id = user_id,
            is_active = True
        )

        if reset_version != user.password_reset_version :
            raise ValidationError({
                    "token": "Invalid or expired password reset link."
                }) 

    except (TokenError, User.DoesNotExist, KeyError,TypeError):
                raise ValidationError({
                    "token": "Invalid or expired password reset link."
                })


    return user,reset_version

