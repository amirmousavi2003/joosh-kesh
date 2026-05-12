from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["id", "phone_number", "full_name", "password", "password_confirm", "role"]
        read_only_fields = ["id", "role"]

    def validate_phone_number(self, value):
        # Minimal sanity check for Iranian mobile numbers (e.g. 09121234567).
        # Deliberately lenient — real-world OTP/SMS verification can replace
        # this later without changing the serializer's public contract.
        if not value.isdigit() or not value.startswith("09") or len(value) != 11:
            raise serializers.ValidationError(
                "Enter a valid Iranian mobile number (e.g. 09121234567)."
            )
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        # role is read-only / never trusted from client input — every
        # self-registered user is forced to Role.CUSTOMER regardless of
        # what (if anything) was sent in the request body.
        validated_data.pop("role", None)
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    phone_number = serializers.CharField()
    password = serializers.CharField(write_only=True)


class UserPublicSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "phone_number", "full_name", "role"]
        read_only_fields = fields
