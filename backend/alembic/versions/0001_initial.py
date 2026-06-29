"""Initial schema

Revision ID: 0001_initial
Revises: 
Create Date: 2026-06-26
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0001_initial'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'users',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('email', sa.String(length=255), nullable=False, unique=True, index=True),
        sa.Column('external_id', sa.String(length=64), nullable=True, unique=True, index=True),
        sa.Column('name', sa.String(length=120), nullable=True),
        sa.Column('role', sa.String(length=80), nullable=True),
        sa.Column('hours_per_day', sa.Integer(), nullable=True),
        sa.Column('peak_focus', sa.String(length=30), nullable=True),
        sa.Column('drift_check_time', sa.String(length=5), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'tasks',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False, index=True),
        sa.Column('title', sa.String(length=240), nullable=False),
        sa.Column('outcome', sa.Text(), nullable=True),
        sa.Column('deadline', sa.Date(), nullable=True, index=True),
        sa.Column('estimate_minutes', sa.Integer(), nullable=True),
        sa.Column('importance', sa.Integer(), nullable=True),
        sa.Column('first_action', sa.Text(), nullable=True),
        sa.Column('blocker', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'dependencies',
        sa.Column('task_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('depends_on_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='CASCADE'), primary_key=True),
    )

    op.create_table(
        'focus_sessions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('task_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('outcome', sa.String(length=50), nullable=True),
        sa.Column('minutes', sa.Integer(), nullable=True),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )


def downgrade():
    op.drop_table('focus_sessions')
    op.drop_table('dependencies')
    op.drop_table('tasks')
    op.drop_table('users')
