
import { Router, type Request, type Response } from "express";
import { supabaseAuth, supabaseAdmin } from "./supabaseAdmin.js";
import { authenticateUser } from "./authMiddleware.js";

const router = Router();

const COOKIE_NAME = "qualiAI_session";

const isProduction = process.env.NODE_ENV === "production";

// Create a secure HTTP-only session cookie.
function setSessionCookie(res: Response, token: string, expiresIn: number) {
    const cookie = [
        `${COOKIE_NAME}=${encodeURIComponent(token)}`,
        "HttpOnly",
        "Path=/",
        "SameSite=Lax",
        `Max-Age=${expiresIn}`,
        ...(isProduction ? ["Secure"] : [])
    ].join("; ");

    res.setHeader("Set-Cookie", cookie);
}

// Clear the session cookie.
function clearSessionCookie(res: Response) {
    const cookie = [
        `${COOKIE_NAME}=`,
        "HttpOnly",
        "Path=/",
        "SameSite=Lax",
        "Max-Age=0",
        ...(isProduction ? ["Secure"] : [])
    ].join("; ");

    res.setHeader("Set-Cookie", cookie);
}

// ==========================================
// USER LOGIN
// ==========================================

router.post("/login", async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
            return;
        }

        const { data, error } =
            await supabaseAuth.auth.signInWithPassword({
                email: email.trim(),
                password
            });

        if (error || !data.user || !data.session) {
            console.error("SUPABASE LOGIN ERROR:", error);
console.error("USER FOUND:", !!data.user);
console.error("SESSION FOUND:", !!data.session);
            res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
            return;
        }

        // Check the user's database profile.
        const { data: profile, error: profileError } =
            await supabaseAdmin
                .from("profiles")
                .select("id, email, role, is_active")
                .eq("id", data.user.id)
                .maybeSingle();
                console.log("PROFILE LOOKUP ERROR:", profileError);
                console.log("PROFILE FOUND:", !!profile);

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
                message: "Invalid account role."
            });
            return;
        }

        // Store the access token in an HTTP-only cookie.
        setSessionCookie(
            res,
            data.session.access_token,
            data.session.expires_in || 3600
        );

        res.status(200).json({
            success: true,
            message: "Login successful.",
            user: {
                id: profile.id,
                email: profile.email,
                role: profile.role
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to log in. Please try again."
        });
    }
});

// ==========================================
// CHECK CURRENT SESSION
// ==========================================

router.get("/me", authenticateUser, (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        user: req.user
    });
});

// ==========================================
// USER LOGOUT
// ==========================================

router.post("/logout", (req: Request, res: Response) => {
    clearSessionCookie(res);

    res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
});

export default router;
