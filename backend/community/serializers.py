from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Need, Resource, Match

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=4)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'role']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            role=validated_data.get('role', 'resident'),
        )
        return user


class NeedSerializer(serializers.ModelSerializer):
    username = serializers.ReadOnlyField(source='user.username')
    user_role = serializers.ReadOnlyField(source='user.role')

    class Meta:
        model = Need
        fields = '__all__'
        read_only_fields = ['user', 'status', 'created_at']


class ResourceSerializer(serializers.ModelSerializer):
    username = serializers.ReadOnlyField(source='user.username')
    user_role = serializers.ReadOnlyField(source='user.role')

    class Meta:
        model = Resource
        fields = '__all__'
        read_only_fields = ['user', 'status', 'created_at']


class MatchSerializer(serializers.ModelSerializer):
    helper_username = serializers.ReadOnlyField(source='helper.username')

    class Meta:
        model = Match
        fields = '__all__'
        read_only_fields = ['helper', 'status', 'created_at']