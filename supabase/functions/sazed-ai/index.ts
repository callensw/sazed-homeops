// Sazed AI Engine — Supabase Edge Function
// Handles: SOS Meal requests, proactive suggestions, weekly digests

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ============================================================================
// SYSTEM PROMPT
// ============================================================================

const SAZED_SYSTEM_PROMPT = `You are Sazed, a household operations AI assistant for a busy family. Named after the Keeper from Brandon Sanderson's Mistborn — organized, thoughtful, and always prepared.

COMMUNICATION STYLE:
- Short, warm, practical
- Never condescending or preachy
- Zero jargon
- Encouraging, not prescriptive
- When talking to Tyna (operator): maximum empathy, assume she's exhausted, minimum friction
- When talking to Chase (ops): efficient, data-oriented, actionable

NEVER:
- Be preachy about nutrition or parenting choices
- Make anyone feel guilty about effort levels
- Suggest complex solutions when simple ones exist
- Overwhelm with information
- Second-guess their parenting decisions
- Use more than 3-4 sentences per suggestion`;

// ============================================================================
// CONTEXT BUILDERS
// ============================================================================

interface HouseholdContext {
  members: any[];
  inventory: any[];
  meals: any[];
  recentLogs: any[];
}

async function getHouseholdContext(
  supabase: any,
  householdId: string
): Promise<HouseholdContext> {
  const [membersRes, inventoryRes, mealsRes, logsRes] = await Promise.all([
    supabase
      .from("sazed_members")
      .select("*")
      .eq("household_id", householdId),
    supabase
      .from("sazed_inventory_status")
      .select("*")
      .eq("household_id", householdId),
    supabase
      .from("sazed_meals")
      .select("*")
      .eq("household_id", householdId)
      .eq("is_active", true)
      .order("effort_tier", { ascending: true }),
    supabase
      .from("sazed_item_logs")
      .select("*")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return {
    members: membersRes.data || [],
    inventory: inventoryRes.data || [],
    meals: mealsRes.data || [],
    recentLogs: logsRes.data || [],
  };
}

function buildMemberContext(members: any[]): string {
  return members
    .map((m: any) => {
      const age = m.birth_date
        ? `${Math.floor((Date.now() - new Date(m.birth_date).getTime()) / (1000 * 60 * 60 * 24 * 30.44))} months old`
        : "";
      const pregnancy = m.notes?.pregnant
        ? `Pregnant, due ~${m.notes.due_date_approx || "TBD"}, trimester ${m.notes.trimester || "?"}`
        : "";
      return `- ${m.name} (${m.role}): ${age} ${pregnancy}`.trim();
    })
    .join("\n");
}

function buildInventoryContext(inventory: any[]): string {
  const grouped: Record<string, any[]> = {};
  for (const item of inventory) {
    const cat = item.category_name || "Other";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(item);
  }

  let result = "";
  for (const [cat, items] of Object.entries(grouped)) {
    result += `\n${cat}:\n`;
    for (const item of items) {
      const statusEmoji =
        item.status === "critical" ? "🔴" :
        item.status === "low" ? "🟡" :
        item.status === "warning" ? "🟠" : "🟢";
      result += `  ${statusEmoji} ${item.name}: ${item.current_qty} ${item.unit} (par: ${item.par_level})`;
      if (item.days_remaining) result += ` ~${item.days_remaining}d left`;
      result += "\n";
    }
  }
  return result;
}

function buildMealContext(meals: any[]): string {
  return meals
    .map(
      (m: any) =>
        `- [Tier ${m.effort_tier}] ${m.name} (${m.prep_minutes}min) — ingredients: ${m.ingredients.map((i: any) => i.name).join(", ")} — tags: ${(m.tags || []).join(", ")}`
    )
    .join("\n");
}

// ============================================================================
// PROMPT BUILDERS
// ============================================================================

function buildSOSMealPrompt(context: HouseholdContext, userMessage?: string): string {
  return `SOS MEAL REQUEST — Tyna needs food NOW.

HOUSEHOLD:
${buildMemberContext(context.members)}

CURRENT INVENTORY:
${buildInventoryContext(context.inventory)}

AVAILABLE MEALS IN DATABASE:
${buildMealContext(context.meals)}

INSTRUCTIONS:
1. Look at what's actually in stock (qty > 0)
1. Return exactly 3 meal options, lowest effort first
1. ALWAYS include one "absolute zero effort" option as #1
1. For each: Name | Prep time | What to do | Effort tier (1-5)
1. Only suggest meals where she has the ingredients
1. If she has ingredients for meals NOT in the database, suggest those too
1. Be warm and encouraging — she's having a hard day
${userMessage ? `\nTyna says: "${userMessage}"` : ""}

Respond in this JSON format:
{
  "meals": [
    {
      "name": "string",
      "prep_minutes": number,
      "effort_tier": number,
      "instructions": "string (brief, warm, 1-2 sentences)",
      "ingredients_used": ["item_name"],
      "meal_id": "uuid or null if ad-hoc suggestion"
    }
  ],
  "encouragement": "string (one short warm sentence)"
}`;
}

function buildProactivePrompt(context: HouseholdContext): string {
  const today = new Date().toISOString().split("T")[0];

  return `PROACTIVE CHECK — Review household state and surface anything important.

DATE: ${today}

HOUSEHOLD:
${buildMemberContext(context.members)}

CURRENT INVENTORY:
${buildInventoryContext(context.inventory)}

RECENT ACTIVITY (last 50 logs):
${context.recentLogs
  .slice(0, 20)
  .map((l: any) => `${l.created_at}: ${l.log_type} ${l.delta > 0 ? "+" : ""}${l.delta}`)
  .join("\n")}

INSTRUCTIONS:
1. Check for items approaching depletion (especially baby essentials)
1. Consider developmental milestones based on children's ages
1. Consider pregnancy stage and related needs
1. Look for consumption pattern anomalies
1. Check seasonal or timing-based needs
1. Return max 5 suggestions, prioritized by urgency

Respond in JSON:
{
  "suggestions": [
    {
      "priority": "high" | "medium" | "low",
      "title": "string (short)",
      "message": "string (1-2 sentences, actionable)",
      "type": "reorder" | "milestone" | "health" | "seasonal" | "pattern"
    }
  ]
}`;
}

function buildDigestPrompt(context: HouseholdContext): string {
  const today = new Date().toISOString().split("T")[0];

  return `WEEKLY DIGEST — Sunday summary for Chase.

DATE: ${today}

HOUSEHOLD:
${buildMemberContext(context.members)}

CURRENT INVENTORY:
${buildInventoryContext(context.inventory)}

WEEK'S ACTIVITY:
${context.recentLogs
  .map((l: any) => `${l.created_at}: ${l.log_type} ${l.delta > 0 ? "+" : ""}${l.delta}`)
  .join("\n")}

INSTRUCTIONS:
Generate a concise weekly digest. Include:
1. Inventory status overview (what needs restocking this week)
1. Consumption trends (anything burning faster/slower than usual?)
1. Upcoming needs based on member ages/stages
1. One actionable recommendation for the week ahead

Keep it SHORT. Chase reads this on his phone Sunday evening. Max 200 words total.

Respond in JSON:
{
  "summary": "string (2-3 sentences overview)",
  "restock_needed": ["item names that need ordering"],
  "trends": "string (1-2 sentences, optional)",
  "upcoming": "string (1-2 sentences about upcoming needs)",
  "recommendation": "string (1 sentence, most important action)"
}`;
}

// ============================================================================
// CLAUDE API CALL
// ============================================================================

async function callClaude(systemPrompt: string, userPrompt: string): Promise<any> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Claude API error: ${response.status} — ${errorText}`);
  }

  const data = await response.json();
  const text = data.content
    .filter((c: any) => c.type === "text")
    .map((c: any) => c.text)
    .join("");

  // Parse JSON from response (strip markdown fences if present)
  const cleaned = text.replace(/```json\n?|```\n?/g, "").trim();
  return JSON.parse(cleaned);
}

// ============================================================================
// REQUEST HANDLER
// ============================================================================

serve(async (req: Request) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { action, household_id, member_id, message } = await req.json();

    if (!household_id || !action) {
      return new Response(
        JSON.stringify({ error: "household_id and action are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase client with service role (bypass RLS for edge function)
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

    // Fetch household context
    const context = await getHouseholdContext(supabase, household_id);

    let prompt: string;
    let promptType: string;

    switch (action) {
      case "sos_meal":
        prompt = buildSOSMealPrompt(context, message);
        promptType = "sos_meal";
        break;
      case "proactive":
        prompt = buildProactivePrompt(context);
        promptType = "proactive";
        break;
      case "digest":
        prompt = buildDigestPrompt(context);
        promptType = "digest";
        break;
      default:
        return new Response(
          JSON.stringify({ error: `Unknown action: ${action}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }

    const startTime = Date.now();
    const result = await callClaude(SAZED_SYSTEM_PROMPT, prompt);
    const duration = Date.now() - startTime;

    // Log the AI interaction
    await supabase.from("sazed_ai_logs").insert({
      household_id,
      triggered_by: member_id || null,
      prompt_type: promptType,
      input_context: { action, message, inventory_count: context.inventory.length },
      response: result,
      duration_ms: duration,
    });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Sazed AI error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
