"""add extended models

Revision ID: 0003
Revises: 0002
Create Date: 2026-06-29

"""
from alembic import op
import sqlalchemy as sa
from datetime import date

# revision identifiers, used by Alembic.
revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade():
    # Create profiles table
    op.create_table(
        'profiles',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False),
        sa.Column('bio', sa.Text(), default=''),
        sa.Column('location', sa.String(120), default=''),
        sa.Column('website', sa.String(500), nullable=True),
        sa.Column('linkedin_url', sa.String(500), nullable=True),
        sa.Column('github_url', sa.String(500), nullable=True),
        sa.Column('skills', sa.Text(), default=''),
        sa.Column('interests', sa.Text(), default=''),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_profiles_user_id', 'profiles', ['user_id'])

    # Create missions table
    op.create_table(
        'missions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(240), nullable=False),
        sa.Column('description', sa.Text(), default=''),
        sa.Column('status', sa.String(50), default='active'),
        sa.Column('priority', sa.Integer(), default=3),
        sa.Column('start_date', sa.Date(), default=date.today),
        sa.Column('target_date', sa.Date(), nullable=False),
        sa.Column('progress', sa.Integer(), default=0),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_missions_user_id', 'missions', ['user_id'])

    # Create projects table
    op.create_table(
        'projects',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('mission_id', sa.Integer(), sa.ForeignKey('missions.id', ondelete='SET NULL'), nullable=True),
        sa.Column('name', sa.String(240), nullable=False),
        sa.Column('description', sa.Text(), default=''),
        sa.Column('color', sa.String(7), default='#3b82f6'),
        sa.Column('status', sa.String(50), default='active'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_projects_user_id', 'projects', ['user_id'])

    # Create notifications table
    op.create_table(
        'notifications',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('type', sa.String(50), nullable=False),
        sa.Column('title', sa.String(240), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('data', sa.Text(), nullable=True),
        sa.Column('read', sa.Integer(), default=0),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_notifications_user_id', 'notifications', ['user_id'])
    op.create_index('ix_notifications_created_at', 'notifications', ['created_at'])

    # Create ai_sessions table
    op.create_table(
        'ai_sessions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('session_type', sa.String(50), nullable=False),
        sa.Column('prompt', sa.Text(), nullable=False),
        sa.Column('response', sa.Text(), nullable=False),
        sa.Column('tokens_used', sa.Integer(), default=0),
        sa.Column('model', sa.String(100), default='gemini'),
        sa.Column('duration_ms', sa.Integer(), default=0),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_ai_sessions_user_id', 'ai_sessions', ['user_id'])

    # Create user_settings table
    op.create_table(
        'user_settings',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False),
        sa.Column('theme', sa.String(20), default='dark'),
        sa.Column('language', sa.String(10), default='en'),
        sa.Column('timezone', sa.String(64), default='UTC'),
        sa.Column('date_format', sa.String(20), default='MM/DD/YYYY'),
        sa.Column('time_format', sa.String(10), default='12h'),
        sa.Column('week_starts_on', sa.String(10), default='monday'),
        sa.Column('default_view', sa.String(20), default='dashboard'),
        sa.Column('notifications_enabled', sa.Integer(), default=1),
        sa.Column('email_notifications', sa.Integer(), default=1),
        sa.Column('push_notifications', sa.Integer(), default=0),
        sa.Column('sound_enabled', sa.Integer(), default=1),
        sa.Column('focus_mode_duration', sa.Integer(), default=25),
        sa.Column('break_duration', sa.Integer(), default=5),
        sa.Column('auto_start_breaks', sa.Integer(), default=0),
        sa.Column('daily_goal_hours', sa.Integer(), default=4),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_user_settings_user_id', 'user_settings', ['user_id'])

    # Create audit_logs table
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('resource_type', sa.String(50), nullable=True),
        sa.Column('resource_id', sa.Integer(), nullable=True),
        sa.Column('ip_address', sa.String(45), nullable=True),
        sa.Column('user_agent', sa.String(500), nullable=True),
        sa.Column('metadata', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP')),
    )
    op.create_index('ix_audit_logs_user_id', 'audit_logs', ['user_id'])
    op.create_index('ix_audit_logs_created_at', 'audit_logs', ['created_at'])


def downgrade():
    op.drop_table('audit_logs')
    op.drop_table('user_settings')
    op.drop_table('ai_sessions')
    op.drop_table('notifications')
    op.drop_table('projects')
    op.drop_table('missions')
    op.drop_table('profiles')
