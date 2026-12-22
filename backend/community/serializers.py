from rest_framework import serializers
from .models import Need, Resource, Match, MatchMessage, MatchRating


class NeedSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Need
        fields = [
            'id',
            'user',
            'username',
            'title',
            'description',
            'category',
            'urgency',
            'location',
            'status',
            'escalated_to_ngo',
            'escalated_at',
            'created_at',
        ]
        read_only_fields = ['user', 'escalated_to_ngo', 'escalated_at', 'created_at']


class ResourceSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = Resource
        fields = [
            'id',
            'user',
            'username',
            'user_role',
            'title',
            'description',
            'category',
            'quantity',
            'location',
            'status',
            'created_at',
        ]
        read_only_fields = ['user', 'created_at']


class MatchSerializer(serializers.ModelSerializer):
    delivery_stage_label = serializers.SerializerMethodField()
    item_title = serializers.SerializerMethodField()
    item_category = serializers.SerializerMethodField()
    item_location = serializers.SerializerMethodField()
    owner_username = serializers.SerializerMethodField()
    owner_email = serializers.SerializerMethodField()
    helper_username = serializers.CharField(source='helper.username', read_only=True)
    helper_email = serializers.EmailField(source='helper.email', read_only=True)

    class Meta:
        model = Match
        fields = [
            'id',
            'need',
            'resource',
            'helper',
            'helper_username',
            'helper_email',
            'owner_username',
            'owner_email',
            'item_title',
            'item_category',
            'item_location',
            'status',
            'delivery_stage',
            'delivery_stage_label',
            'handover_note',
            'handover_updated_at',
            'created_at',
        ]
        read_only_fields = ['helper', 'handover_updated_at', 'created_at']

    def get_delivery_stage_label(self, obj):
        return obj.get_delivery_stage_display()

    def _source_item(self, obj):
        return obj.need or obj.resource

    def get_item_title(self, obj):
        item = self._source_item(obj)
        return item.title if item else ''

    def get_item_category(self, obj):
        item = self._source_item(obj)
        return item.category if item else ''

    def get_item_location(self, obj):
        item = self._source_item(obj)
        return item.location if item else ''

    def get_owner_username(self, obj):
        item = self._source_item(obj)
        return item.user.username if item and item.user else ''

    def get_owner_email(self, obj):
        item = self._source_item(obj)
        return item.user.email if item and item.user else ''


class MatchMessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source='sender.username', read_only=True)

    class Meta:
        model = MatchMessage
        fields = ['id', 'match', 'sender', 'sender_username', 'content', 'created_at']
        read_only_fields = ['match', 'sender', 'created_at']


class MatchRatingSerializer(serializers.ModelSerializer):
    rater_username = serializers.CharField(source='rater.username', read_only=True)
    rated_username = serializers.CharField(source='rated_user.username', read_only=True)

    class Meta:
        model = MatchRating
        fields = [
            'id',
            'match',
            'rater',
            'rater_username',
            'rated_user',
            'rated_username',
            'stars',
            'feedback',
            'created_at',
        ]
        read_only_fields = ['match', 'rater', 'rated_user', 'created_at']