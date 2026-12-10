/* =========================================================
    account.functions — dados da conta no servidor
    ---------------------------------------------------------
    Todas as funções daqui rodam no servidor e exigem que a
    pessoa esteja logada (middleware requireSupabaseAuth).
    • getMyAccount  → cronograma, setup, nome e foto da conta
    • saveMyPlan    → salva o cronograma
    • saveMySetup   → salva as medidas do skate
    ========================================================= */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { readSavedSetup, type Setup } from "@/lib/setup";
import { normalizePlan, planInputSchema, validatePlanChanges, type Plan } from "@/lib/training-plan";
import { z } from "zod";
import { textInputSchema } from "@/lib/text-input";

/** Plano em JSON: listas por dia, mais metadado de inicialização do alongamento. */
export type CloudPlan = Plan;

/** Dados da conta como o site precisa ver */
export type AccountInfo = {
  planData: CloudPlan;
  displayName: string | null;
  avatarUrl: string | null;
  setup: Setup;
};

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountInfo> => {
    const { supabase, userId } = context;

    // Perfil guarda o cronograma na nuvem (coluna plan) + nome/foto/setup
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan, display_name, avatar_url, truck, shape, wheel, bearing")
      .eq("id", userId)
      .maybeSingle();

    return {
      planData: normalizePlan(profile?.plan),
      displayName: profile?.display_name ?? null,
      avatarUrl: profile?.avatar_url ?? null,
      setup: readSavedSetup({
        truck: profile?.truck,
        shape: profile?.shape,
        wheel: profile?.wheel,
        bearing: profile?.bearing,
      }),
    };
  });

export const saveMyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ plan: planInputSchema }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: previous, error: readError } = await supabase.from("profiles").select("plan").eq("id", userId).maybeSingle();
    if (readError) throw readError;
    const plan = validatePlanChanges(data.plan, previous?.plan);

    const { error } = await supabase
      .from("profiles")
      .update({ plan })
      .eq("id", userId);

    if (error) throw error;
    return { ok: true };
  });

/**
 * Salva as medidas do skate na conta da própria pessoa.
 * As regras de acesso só deixam cada pessoa mexer na própria ficha.
 */
export const saveMySetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ setup: z.object({
    truck: z.string(), shape: z.string(), wheel: z.string(), bearing: z.string(),
  }).strict() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: previous, error: readError } = await supabase.from("profiles").select("truck, shape, wheel, bearing").eq("id", userId).maybeSingle();
    if (readError) throw readError;
    for (const key of ["truck", "shape", "wheel", "bearing"] as const) {
      if (data.setup[key] !== previous?.[key]) textInputSchema().parse(data.setup[key]);
    }

    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: userId,
          truck: data.setup.truck,
          shape: data.setup.shape,
          wheel: data.setup.wheel,
          bearing: data.setup.bearing,
        },
        { onConflict: "id" },
      );

    if (error) throw error;
    return { ok: true };
  });
