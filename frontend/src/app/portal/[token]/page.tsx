"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function TokenRedemptionPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function redeemToken() {
      try {
        if (!token) {
          setError("Invalid client access link.");
          return;
        }

        console.log("Token from URL:", JSON.stringify(token));

        // 1. Check for an existing Auth user.
        // `user` is reassigned below (anonymous auth), so the destructuring must
        // stay `let`; `userError` is read-only but part of the same pattern.
        // eslint-disable-next-line prefer-const
        let {
          data: { user },
          error: userError,
        } = await supabaseBrowser.auth.getUser();

        if (userError) {
          console.error("Get user error:", userError);
        }

        console.log("Existing Auth user:", user);

        // 2. Create an anonymous Auth user if one doesn't exist.
        if (!user) {
          console.log("No Auth user. Creating anonymous session...");

          const { data: authData, error: authError } =
            await supabaseBrowser.auth.signInAnonymously();

          if (authError) {
            console.error("Anonymous Auth error:", authError);
            setError(
              `Unable to create secure client session: ${authError.message}`,
            );
            return;
          }

          user = authData.user;

          console.log("Anonymous Auth user created:", user);
        }

        // 3. Verify that we actually have an Auth user.
        if (!user) {
          setError("Unable to establish client authentication.");
          return;
        }

        console.log("Authenticated user ID:", user.id);

        // 4. Verify the session exists before calling the RPC.
        const {
          data: { session },
          error: sessionError,
        } = await supabaseBrowser.auth.getSession();

        if (sessionError) {
          console.error("Get session error:", sessionError);
          setError("Unable to verify the client session.");
          return;
        }

        if (!session) {
          setError("No Supabase authentication session was created.");
          return;
        }

        console.log("Supabase session exists:", true);

        // 5. Redeem the client access token.
        console.log("Calling redeem_client_token...");

        const { data: redeemData, error: redeemError } =
          await supabaseBrowser.rpc("redeem_client_token", {
            p_token: token,
          });

        if (redeemError) {
          console.error("Token redemption failed:", redeemError);
          setError(redeemError.message);
          return;
        }

        console.log("Token redeemed successfully:", redeemData);

        // 6. The token is no longer needed in the URL.
        window.location.href = "/portal/dashboard";
      } catch (err) {
        console.error("Unexpected redemption error:", err);
        setError("An unexpected error occurred.");
      }
    }

    redeemToken();
  }, [token]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">Unable to access client portal</h1>

          <p className="mt-2 text-muted-foreground">{error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Opening Client Portal...</h1>

        <p className="mt-2 text-muted-foreground">
          Please wait while we securely verify your access.
        </p>
      </div>
    </main>
  );
}
