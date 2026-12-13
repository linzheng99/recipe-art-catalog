import { useRef, useState } from "react";
import { MealIllustration, methods, heatLabels } from "./meal-artwork";
import { MealDetail } from "./meal-detail";
import type { MealCatalog, MealPlan } from "@/lib/meal-planner.mjs";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function MealGallery({
  matches,
  data,
}: {
  matches: MealPlan[];
  data: MealCatalog;
}) {
  const [active, setActive] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const activePlan = data.meals.find((plan) => plan.id === active);
  return (
    <Dialog
      open={Boolean(activePlan)}
      onOpenChange={(open) => {
        if (!open) setActive(null);
      }}
    >
      <ul className="meal-grid" role="list" aria-label="餐食搭配">
        {matches.map((plan) => {
          const { energy_kcal, protein_g } = plan.default_portion.nutrients;
          return (
            <li key={plan.id} className="meal-card">
              <div className="meal-card-cover">
                <MealIllustration plan={plan} />
              </div>
              <div className="meal-card-body">
                <p className="meal-card-nutrition">
                  <span>
                    {energy_kcal === null
                      ? "热量未知"
                      : `每份约 ${Math.round(energy_kcal)} kcal`}
                  </span>
                  <span>
                    蛋白质{" "}
                    {protein_g === null ? "未知" : `${protein_g.toFixed(1)} g`}
                  </span>
                </p>
                <h2 className="meal-card-title">{plan.name}</h2>
                <div className="meal-card-meta">
                  <p>
                    {data.scenes[plan.scene]} · 约 {plan.prep_minutes} 分钟
                  </p>
                  <p>
                    {plan.channel} · {heatLabels[plan.heat]}
                  </p>
                </div>
                <div className="meal-card-footer">
                  <p>{methods[plan.method]}</p>
                  <Button
                    className="meal-card-action"
                    aria-label="查看餐食详情"
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      trigger.current = event.currentTarget;
                      setActive(plan.id);
                    }}
                  >
                    <span>
                      <span className="hidden sm:inline">查看</span>
                      餐食详情
                    </span>
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {activePlan && (
        <MealDetail
          key={activePlan.id}
          plan={activePlan}
          scene={data.scenes[activePlan.scene]}
          items={data.items}
          guidance={data.guidance}
          restoreFocus={() => trigger.current?.focus()}
        />
      )}
    </Dialog>
  );
}
