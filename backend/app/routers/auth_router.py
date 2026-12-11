"""Authentication, profile, and role-based user management routes."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    sanitize_user,
    verify_password,
)
from ..database import db_session, mirror_to_supabase, row_to_dict, rows_to_list, utc_now_iso
from ..models import ProfileUpdate, TokenResponse, UserLogin, UserOut, UserRegister, UserUpdateAdmin


router = APIRouter(prefix="/api/auth", tags=["Authentication & Users"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister):
    with db_session() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?", (payload.email,)
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

        # Public self-registration only permits student or faculty; administrators are provisioned by admins
        assigned_role = payload.role if payload.role in ("student", "faculty") else "student"
        pw_hash = hash_password(payload.password)
        created_at = utc_now_iso()

        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, role, department, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)
            """,
            (
                payload.full_name.strip(),
                payload.email,
                pw_hash,
                assigned_role,
                payload.department.strip(),
                created_at,
            ),
        )
        new_user = dict(conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone())

    mirror_to_supabase(
        "users",
        {
            "full_name": new_user["full_name"],
            "email": new_user["email"],
            "password_hash": pw_hash,
            "role": assigned_role,
            "department": new_user["department"],
            "is_active": True,
            "created_at": created_at,
        },
    )

    clean = sanitize_user(new_user)
    token = create_access_token(clean)
    return {"access_token": token, "token_type": "bearer", "user": clean}


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin):
    email = payload.email.strip().lower()
    with db_session() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone())

    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not row["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This user account has been deactivated by an administrator.",
        )

    clean = sanitize_user(row)
    token = create_access_token(clean)
    return {"access_token": token, "token_type": "bearer", "user": clean}


@router.get("/me", response_model=UserOut)
def get_me(current_user=Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserOut)
def update_profile(payload: ProfileUpdate, current_user=Depends(get_current_user)):
    updates = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()
    if payload.department is not None:
        updates["department"] = payload.department.strip()

    if not updates:
        return current_user

    set_clause = ", ".join(f"{k} = ?" for k in updates)
    params = list(updates.values()) + [current_user["id"]]
    with db_session() as conn:
        conn.execute(f"UPDATE users SET {set_clause} WHERE id = ?", params)
        row = dict(conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone())
    return sanitize_user(row)


@router.get("/users", response_model=List[UserOut])
def list_users(_admin=Depends(require_roles("administrator"))):
    with db_session() as conn:
        rows = rows_to_list(conn.execute("SELECT * FROM users ORDER BY created_at DESC").fetchall())
    return [sanitize_user(r) for r in rows]


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user_admin(
    user_id: int,
    payload: UserUpdateAdmin,
    admin=Depends(require_roles("administrator")),
):
    if user_id == admin["id"] and payload.is_active is False:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate themselves.")

    with db_session() as conn:
        existing = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="User not found.")

        updates = {}
        if payload.role is not None:
            updates["role"] = payload.role
        if payload.is_active is not None:
            updates["is_active"] = 1 if payload.is_active else 0
        if payload.department is not None:
            updates["department"] = payload.department.strip()

        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(
                f"UPDATE users SET {set_clause} WHERE id = ?",
                list(updates.values()) + [user_id],
            )
        updated = dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())
    return sanitize_user(updated)
