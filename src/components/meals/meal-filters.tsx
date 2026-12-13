import { useState, type ReactNode } from "react";
import {
  matchesMeal,
  allergenLabels,
  type Allergen,
  type MealCatalog,
  type MealPlan,
} from "@/lib/meal-planner.mjs";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function MealFilters({
  data,
  children,
}: {
  data: MealCatalog;
  children: (matches: MealPlan[]) => ReactNode;
}) {
  const [scene, setScene] = useState("");
  const [noHeat, setNoHeat] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [protein, setProtein] = useState("");
  const [allergen, setAllergen] = useState<Allergen | "">("");
  const matches = data.meals.filter((plan) =>
    matchesMeal(plan, plan.default_portion, {
      scene,
      heat: noHeat ? "none" : undefined,
      maxMinutes: minutes === "" ? undefined : Number(minutes),
      minProtein: protein === "" ? undefined : Number(protein),
      excludeDeclaredAllergen: allergen || undefined,
    }),
  );
  return (
    <>
      {" "}
      <div className="query-bar">
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
          role="group"
          aria-label="餐食筛选"
        >
          <div className="inline-flex items-center gap-2">
            <Label htmlFor="meal-scene">用餐场景</Label>
            <Select
              value={scene || "all"}
              onValueChange={(value) => setScene(value === "all" ? "" : value)}
            >
              <SelectTrigger id="meal-scene" className="min-h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="all">全部场景</SelectItem>
                  {Object.entries(data.scenes).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="inline-flex items-center gap-2">
            <Label htmlFor="meal-max-minutes">最多准备分钟</Label>
            <Input
              id="meal-max-minutes"
              className="h-9 w-20"
              type="number"
              min="0"
              step="1"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </div>
          <div className="inline-flex items-center gap-2">
            <Label htmlFor="meal-min-protein">每份最低蛋白质（g）</Label>
            <Input
              id="meal-min-protein"
              className="h-9 w-20"
              type="number"
              min="0"
              step="any"
              value={protein}
              onChange={(event) => setProtein(event.target.value)}
            />
          </div>
          <div className="inline-flex items-center gap-2">
            <Label htmlFor="meal-allergen">排除已列配方中的过敏原</Label>
            <Select
              value={allergen || "all"}
              onValueChange={(value) =>
                setAllergen(value === "all" ? "" : (value as Allergen))
              }
            >
              <SelectTrigger id="meal-allergen" className="min-h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="all">不限</SelectItem>
                  {Object.entries(allergenLabels).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="flex basis-full items-center justify-between gap-2">
            <Button
              size="sm"
              variant={noHeat ? "secondary" : "outline"}
              aria-pressed={noHeat}
              onClick={() => setNoHeat(!noHeat)}
            >
              无需加热
            </Button>
            <span className="result-count" role="status" aria-live="polite">
              {matches.length} 套餐食
            </span>
          </div>
        </div>
        {allergen && (
          <p className="mt-2 text-sm text-muted-foreground">
            此筛选排除实际配料待核对的餐食。交叉接触仍需确认。
          </p>
        )}
      </div>
      {matches.length === 0 && <p role="status">没有符合当前条件的餐食。</p>}
      {children(matches)}
    </>
  );
}
