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
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            role=validated_data.get('role', 'resident'),
        )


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
    helper_email = serializers.ReadOnlyField(source='helper.email')
    helper_role = serializers.ReadOnlyField(source='helper.role')
    item_title = serializers.SerializerMethodField()
    item_category = serializers.SerializerMethodField()
    item_location = serializers.SerializerMethodField()
    owner_username = serializers.SerializerMethodField()
    owner_email = serializers.SerializerMethodField()

    class Meta:
        model = Match
        fields = '__all__'
        read_only_fields = ['helper', 'status', 'created_at']

    def get_item_title(self, obj):
        if obj.need:
            return obj.need.title
        if obj.resource:
            return obj.resource.title
        return "Community Item"

    def get_item_category(self, obj):
        if obj.need:
            return obj.need.category
        if obj.resource:
            return obj.resource.category
        return ""

    def get_item_location(self, obj):
        if obj.need:
            return obj.need.location
        if obj.resource:
            return obj.resource.location
        return ""

    def get_owner_username(self, obj):
        if obj.need:
            return obj.need.user.username
        if obj.resource:
            return obj.resource.user.username
        return ""

    def get_owner_email(self, obj):
        if obj.need:
            return obj.need.user.email
        if obj.resource:
            return obj.resource.user.email
        return ""