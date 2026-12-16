import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";

const input = z.object({
  loginId: z.string().uuid(),
  pin: z.string().min(1).max(32),
});

export type PinLoginResult =
  | { status: "ok"; accessToken: string; refreshToken: string }
  | { status: "wrong" | "locked" | "error" };

/**
 * Login público por nome + senha. A senha é conferida no banco (com bloqueio
 * após tentativas erradas) e só então o servidor emite a sessão.
 */
export const loginWithPin = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }): Promise<PinLoginResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const check = await supabaseAdmin.rpc("check_login_pin", {
      _login_id: data.loginId,
      _pin: data.pin,
    });
    if (check.error) {
      console.error(check.error);
      return { status: "error" };
    }
    if (check.data === "locked") return { status: "locked" };
    if (check.data !== "ok") return { status: "wrong" };

    const { data: login, error: loginError } = await supabaseAdmin
      .from("login_users")
      .select("id, role, user_id")
      .eq("id", data.loginId)
      .single();
    if (loginError) {
      console.error(loginError);
      return { status: "error" };
    }

    const email = `usuario-${login.id}@login.patio-rsp.com.br`;
    let userId = login.user_id;
    if (!userId) {
      const created = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: true });
      if (created.error || !created.data.user) {
        console.error(created.error);
        return { status: "error" };
      }
      userId = created.data.user.id;
      const linked = await supabaseAdmin
        .from("login_users")
        .update({ user_id: userId })
        .eq("id", login.id);
      if (linked.error) {
        console.error(linked.error);
        return { status: "error" };
      }
    }

    const stale = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .neq("role", login.role);
    if (stale.error) {
      console.error(stale.error);
      return { status: "error" };
    }

    const role = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: login.role }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (role.error) {
      console.error(role.error);
      return { status: "error" };
    }

    const link = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) {
      console.error(link.error);
      return { status: "error" };
    }

    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const publicClient = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (req, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
            h.delete("Authorization");
          }
          h.set("apikey", key);
          return fetch(req, { ...init, headers: h });
        },
      },
    });
    const verified = await publicClient.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
    if (verified.error || !verified.data.session) {
      console.error(verified.error);
      return { status: "error" };
    }
    return {
      status: "ok",
      accessToken: verified.data.session.access_token,
      refreshToken: verified.data.session.refresh_token,
    };
  });
