
import type { Request, Response, NextFunction } from "express";
import { supabaseAuth, supabaseAdmin } from "./supabaseAdmin.js";

export interface AuthenticatedUser {
    id: string;
    email: string;
    role: "admin" | "user";
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}

const SESSION_COOKIE_NAME = "qualiAI_session";

// Read the session cookie without requiring cookie-parser.
function getSessionToken(req: Request): string | null {
    const cookies = req.headers.cookie;

    if (!cookies) {
        return null;
    }

    const sessionCookie = cookies
        .split(";")
        .map(cookie => cookie.trim())
        .find(cookie =>
            cookie.startsWith(`${SESSION_COOKIE_NAME}=`)
        );

    if (!sessionCookie) {
        return null;
    }

    return decodeURIComponent(
        sessionCookie.substring(SESSION_COOKIE_NAME.length + 1)
    );
}

// Verify login and check whether the account is active.
export async function authenticateUser(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const token = getSessionToken(req);

        if (!token) {
            res.status(401).json({
                success: false,
                message: "Please log in to continue."
            });
            return;
        }

        const {
            data: { user },
            error: authError
        } = await supabaseAuth.auth.getUser(token);

        if (authError || !user) {
            res.status(401).json({
                success: false,
                message: "Your session is invalid or expired. Please log in again."
            });
            return;
        }

        const { data: profile, error: profileError } =
            await supabaseAdmin
                .from("profiles")
                .select("id, email, role, is_active")
                .eq("id", user.id)
                .maybeSingle();

        if (profileError || !profile) {
            res.status(403).json({
                success: false,
                message: "User profile not found. Contact your administrator."
            });
            return;
        }

        if (!profile.is_active) {
            res.status(403).json({
                success: false,
                message: "Your account is inactive. Contact your administrator."
            });
            return;
        }

        if (profile.role !== "admin" && profile.role !== "user") {
            res.status(403).json({
                success: false,
                message: "Your account role is invalid."
            });
            return;
        }

        req.user = {
            id: profile.id,
            email: profile.email,
            role: profile.role
        };

        next();

    } catch (error) {
        console.error("Authentication error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to verify your session."
        });
    }
}

// Restrict an endpoint to administrators.
export function requireAdmin(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    if (!req.user || req.user.role !== "admin") {
        res.status(403).json({
            success: false,
            message: "Administrator access is required."
        });
        return;
    }

    next();
}
