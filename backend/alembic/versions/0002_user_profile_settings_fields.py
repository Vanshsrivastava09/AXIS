"""Add user profile and settings fields

Revision ID: 0002_user_profile_settings_fields
Revises: 0001_initial
Create Date: 2026-06-29
"""

from alembic import op
import sqlalchemy as sa


revision = "0002_user_profile_settings_fields"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("avatar_url", sa.String(length=500), nullable=True))
    op.add_column("users", sa.Column("timezone", sa.String(length=64), nullable=True, server_default="UTC"))
    op.add_column("users", sa.Column("working_hours", sa.String(length=60), nullable=True, server_default="09:00-17:00"))
    op.add_column("users", sa.Column("focus_time", sa.String(length=60), nullable=True, server_default="10:00-12:00"))

    op.add_column("users", sa.Column("theme", sa.String(length=20), nullable=True, server_default="dark"))
    op.add_column("users", sa.Column("notifications_enabled", sa.Integer(), nullable=True, server_default="1"))
    op.add_column("users", sa.Column("security_alerts", sa.Integer(), nullable=True, server_default="1"))
    op.add_column("users", sa.Column("language", sa.String(length=20), nullable=True, server_default="en"))
    op.add_column("users", sa.Column("ai_voice_enabled", sa.Integer(), nullable=True, server_default="0"))
    op.add_column("users", sa.Column("email_notifications", sa.Integer(), nullable=True, server_default="1"))
    op.add_column("users", sa.Column("reminder_preferences", sa.Text(), nullable=True, server_default="all"))


def downgrade():
    op.drop_column("users", "reminder_preferences")
    op.drop_column("users", "email_notifications")
    op.drop_column("users", "ai_voice_enabled")
    op.drop_column("users", "language")
    op.drop_column("users", "security_alerts")
    op.drop_column("users", "notifications_enabled")
    op.drop_column("users", "theme")
    op.drop_column("users", "focus_time")
    op.drop_column("users", "working_hours")
    op.drop_column("users", "timezone")
    op.drop_column("users", "avatar_url")
