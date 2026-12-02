from django.core.mail import send_mail,EmailMultiAlternatives
from django.conf import settings

from users.models import EmailOtp


def send_otp_email(user,
                   raw_otp,
                   purpose=EmailOtp.Purpose.EMAIL_VERIFICATION,
                   target_email=None):

    if purpose == EmailOtp.Purpose.CHANGE_EMAIL:
        recipient_email = target_email
        subject = "Verify Your New Email Address - VECTIS"
        message = f"""

Hello {user.first_name},

You requested to change your VECTIS account email address.

Your email verification OTP is: {raw_otp}

This OTP is valid for 5 minutes.

If you did not request this change, please ignore this email.

Regards,
VECTIS Team
"""
    else:
        recipient_email = user.email
        subject = "Verify Your VECTIS Account"

        message = f"""
Hello {user.first_name},

Thank you for registering with VECTIS.

Your email verification OTP is: {raw_otp}

This OTP is valid for 5 minutes.

If you did not request this verification, please ignore this email.

Regards,
VECTIS Team
"""


    return send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient_email],
        fail_silently=False
    )

def send_reset_password_mail(user, reset_link):

    subject = "Reset Your VECTIS Password"
    plain_message = f"""
    Hello {user.first_name},
    
    We received a request to reset your VECTIS account password.
    
    Your password reset Link is: {reset_link}
    
    This Link is valid for 5 minutes.
    
    If you did not request this, please ignore this email.
    
    Regards,
    VECTIS Team
    """

    email=EmailMultiAlternatives(
            subject=subject,
            body=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user.email]
        )

    html_message = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your VECTIS Password</title>
    </head>

    <body style="
        margin: 0;
        padding: 40px 15px;
        background-color: #f4f4f4;
        font-family: Arial, Helvetica, sans-serif;
    ">

        <div style="
            max-width: 500px;
            margin: 0 auto;
            padding: 40px 30px;
            background-color: #ffffff;
            border-radius: 8px;
            text-align: center;
        ">

            <h1 style="
                margin: 0 0 30px;
                color: #111111;
                font-size: 30px;
                letter-spacing: 5px;
            ">
                VECTIS
            </h1>

            <h2 style="
                color: #111111;
                font-size: 22px;
            ">
                Reset Your Password
            </h2>

            <p style="
                color: #555555;
                font-size: 15px;
                line-height: 1.7;
                text-align: left;
            ">
                Hello {user.first_name},
                <br><br>
                We received a request to reset your VECTIS account password.
                Click the button below to create a new password.
            </p>

            <a href="{reset_link}" style="
                display: inline-block;
                margin: 25px 0;
                padding: 14px 30px;
                background-color: #111111;
                color: #ffffff;
                text-decoration: none;
                font-size: 14px;
                font-weight: bold;
                letter-spacing: 1px;
                border-radius: 4px;
            ">
                RESET PASSWORD
            </a>

            <p style="
                color: #777777;
                font-size: 13px;
                line-height: 1.6;
            ">
                This password reset link is valid for 5 minutes.
            </p>

            <p style="
                color: #777777;
                font-size: 13px;
                line-height: 1.6;
                text-align: left;
            ">
                If you did not request a password reset, please ignore this email.
                Your account remains secure.
            </p>

            <hr style="
                margin: 30px 0 20px;
                border: none;
                border-top: 1px solid #eeeeee;
            ">

            <p style="
                color: #999999;
                font-size: 12px;
            ">
                Regards,<br>
                VECTIS Team
            </p>

        </div>

    </body>
    </html>
    """

    email.attach_alternative(html_message, "text/html")
    email.send(fail_silently=False)

    