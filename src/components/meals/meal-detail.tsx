import { useState } from "react";
import { mealArtworkURLs, methods, heatLabels } from "./meal-artwork";
import { MealSlotEditor } from "./meal-slot-editor";
import { MealResult } from "./meal-result";
import { safeExternalURL } from "@/lib/catalog";
import {
  calculateMeal,
  type MealPlan,
  type MealCatalog,
  type MealChanges,
} from "@/lib/meal-planner.mjs";
import { ChevronDown, Copy } from "lucide-react";
import { ArtworkDialog, ArtworkDownloads } from "@/components/artwork-dialog";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { copyAddress } from "@/lib/clipboard";
import { Button } from "@/components/ui/button";
export function MealDetail({
  plan,
  items,
  scene,
  guidance,
  restoreFocus,
}: {
  plan: MealPlan;
  items: MealCatalog["items"];
  scene: string;
  guidance?: MealCatalog["guidance"];
  restoreFocus: () => void;
}) {
  const [changes, setChanges] = useState<MealChanges>({});
  const [half, setHalf] = useState(false);
  let result;
  try {
    result = calculateMeal(plan, items, changes, half ? 0.5 : 1);
  } catch {
    result = null;
  }

  const urls = mealArtworkURLs(plan);
  return (
    <ArtworkDialog
      title={plan.name}
      description={plan.member_note}
      preview={
        urls && (
          <img
            src={urls["512"]}
            width={512}
            height={512}
            alt={`${plan.name}整餐插画`}
          />
        )
      }
      restoreFocus={restoreFocus}
      summary={
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{scene}</Badge>
            <Badge variant="secondary">{methods[plan.method]}</Badge>
          </div>
          <p className="text-muted-foreground">
            {plan.channel} · {heatLabels[plan.heat]} · 约 {plan.prep_minutes}{" "}
            分钟
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={half ? "outline" : "secondary"}
              aria-pressed={!half}
              onClick={() => setHalf(false)}
            >
              整份
            </Button>
            <Button
              size="sm"
              variant={half ? "secondary" : "outline"}
              aria-pressed={half}
              onClick={() => setHalf(true)}
            >
              半份
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setChanges({});
                setHalf(false);
              }}
            >
              恢复默认份量
            </Button>
          </div>
          {plan.variations && (
            <div className="space-y-2" aria-label="其他搭配">
              <p className="text-sm font-medium">试试其他搭配</p>
              <div className="flex flex-wrap gap-2">
                {plan.variations.map((variation) => (
                  <Button
                    key={variation.id}
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setChanges(variation.changes);
                      setHalf(false);
                    }}
                  >
                    {variation.name}
                  </Button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                插画示意默认搭配，下方用量与营养随替换更新。
              </p>
            </div>
          )}
          {half && (
            <p className="text-sm text-muted-foreground">
              下方用量仍按整份编辑，营养结果按各项的一半计算。
            </p>
          )}
          <MealResult result={result} half={half} />
          {urls && plan.artwork && (
            <>
              <ArtworkDownloads
                name={`meal-${plan.id}`}
                variants={plan.artwork.variants}
                url={(size) => urls[size]}
              />
              <Button
                className="justify-self-start"
                variant="ghost"
                onClick={() => void copyAddress(urls["256"])}
              >
                <Copy aria-hidden="true" />
                复制图片地址
              </Button>
            </>
          )}
        </div>
      }
    >
      <section
        className="mt-6 grid gap-3"
        aria-labelledby="meal-ingredients-heading"
      >
        <h3 className="text-base font-semibold" id="meal-ingredients-heading">
          食材用量与来源
        </h3>
        <ul className="grid gap-3">
          {plan.slots.map((slot) => (
            <MealSlotEditor
              key={slot.id}
              slot={slot}
              items={items}
              change={changes[slot.id]}
              onChange={(choice) =>
                setChanges((previous) => ({ ...previous, [slot.id]: choice }))
              }
            />
          ))}
        </ul>
      </section>
      {guidance && (
        <Collapsible className="recipe-details text-sm">
          <CollapsibleTrigger className="inline-flex items-center gap-1">
            搭配与标签参考
            <ChevronDown className="size-4" aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-3">
            {guidance.references.map(
              (reference) =>
                safeExternalURL(reference.url) && (
                  <p key={reference.id}>
                    <a
                      className="underline"
                      href={reference.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {reference.title}
                    </a>{" "}
                    · {reference.version}
                    <br />
                    {reference.use}
                  </p>
                ),
            )}
          </CollapsibleContent>
        </Collapsible>
      )}
    </ArtworkDialog>
  );
}
