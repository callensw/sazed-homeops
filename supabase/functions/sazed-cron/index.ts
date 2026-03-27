// Scheduled tasks: daily proactive check + weekly digest
// Cron schedules to configure:
//   Daily proactive check: 0 10 * * *    (10am daily)
//   Weekly digest:         0 18 * * 0    (6pm Sunday)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { task } = await req.json().catch(() => ({ task: "proactive" }));
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

    // Get all active households
    const { data: households } = await supabase
      .from("sazed_households")
      .select("id");

    if (!households || households.length === 0) {
      return new Response(JSON.stringify({ message: "No households found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];

    for (const household of households) {
      const action = task === "digest" ? "digest" : "proactive";

      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/sazed-ai`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
          },
          body: JSON.stringify({
            action,
            household_id: household.id,
          }),
        }
      );

      const result = await response.json();

      // For proactive checks, create notifications from suggestions
      if (action === "proactive" && result.suggestions) {
        const { data: opsParent } = await supabase
          .from("sazed_members")
          .select("id")
          .eq("household_id", household.id)
          .eq("view_mode", "ops")
          .limit(1)
          .single();

        if (opsParent) {
          const notifications = result.suggestions
            .filter((s: any) => s.priority === "high" || s.priority === "medium")
            .map((s: any) => ({
              household_id: household.id,
              target_member_id: opsParent.id,
              type: "proactive",
              title: s.title,
              message: s.message,
              data: { suggestion_type: s.type, priority: s.priority },
            }));

          if (notifications.length > 0) {
            await supabase.from("sazed_notifications").insert(notifications);
          }
        }
      }

      // For digests, notify the ops parent
      if (action === "digest") {
        const { data: opsParent } = await supabase
          .from("sazed_members")
          .select("id")
          .eq("household_id", household.id)
          .eq("view_mode", "ops")
          .limit(1)
          .single();

        if (opsParent) {
          await supabase.from("sazed_notifications").insert({
            household_id: household.id,
            target_member_id: opsParent.id,
            type: "digest",
            title: "📊 Weekly Sazed Digest",
            message: result.summary || "Your weekly household summary is ready.",
            data: result,
          });
        }
      }

      results.push({ household_id: household.id, action, success: true });
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Sazed cron error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
