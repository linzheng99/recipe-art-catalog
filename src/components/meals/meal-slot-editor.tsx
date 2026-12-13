import { ChevronDown } from "lucide-react";
import { safeExternalURL } from "@/lib/catalog";
import {
  resolveMealChoice,
  type MealCatalog,
  type MealSlot,
  type MealChoice,
} from "@/lib/meal-planner.mjs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
const roles = {
  staple: "主食",
  protein: "蛋白质食物",
  produce: "蔬果",
  drink: "饮品",
  dairy: "乳品",
  side: "配菜",
  sauce: "另配酱汁",
  oil: "食用油",
};

export function MealSlotEditor({
  slot,
  items,
  change,
  onChange,
}: {
  slot: MealSlot;
  items: MealCatalog["items"];
  change?: Partial<MealChoice>;
  onChange: (choice: Partial<MealChoice>) => void;
}) {
  const { item_id: itemId, amount } = resolveMealChoice(slot, change);
  const item = items[itemId];
  const choices = [slot, ...slot.alternatives];
  return (
    <li className="grid gap-2 border-b border-border pb-3">
      <div className="flex flex-wrap items-center gap-2">
        {choices.length > 1 ? (
          <div className="grid min-w-0 gap-1">
            <Label htmlFor={`meal-item-${slot.id}`}>{roles[slot.role]}</Label>
            <Select
              value={itemId}
              onValueChange={(item_id) => onChange({ item_id })}
            >
              <SelectTrigger id={`meal-item-${slot.id}`} className="max-w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {choices.map((choice) => (
                    <SelectItem key={choice.item_id} value={choice.item_id}>
                      {items[choice.item_id].name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        ) : (
          <p className="text-sm">
            {roles[slot.role]} · {item.name}
          </p>
        )}
        <div className="grid gap-1">
          <Label htmlFor={`meal-amount-${slot.id}`}>
            {roles[slot.role]}
            {item.unit === "g" ? "克数" : "份数"}
          </Label>
          <Input
            id={`meal-amount-${slot.id}`}
            className="w-24"
            type="number"
            min={slot.optional ? 0 : item.unit === "g" ? 0.1 : 1}
            max={item.unit === "g" ? 3000 : 10}
            step={item.unit === "g" ? "any" : "1"}
            value={Number.isNaN(amount) ? "" : amount}
            onChange={(e) =>
              onChange({ item_id: itemId, amount: e.target.valueAsNumber })
            }
          />
        </div>
        {slot.optional && amount !== 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ item_id: itemId, amount: 0 })}
          >
            去掉{roles[slot.role]}
          </Button>
        )}
      </div>
      {item.serving_label && (
        <p className="text-xs text-muted-foreground">
          每份规格 {item.serving_label} ·{" "}
          {item.serving_g === null ? "克重未核实" : `${item.serving_g} g`}
        </p>
      )}
      <Collapsible className="text-sm">
        <CollapsibleTrigger className="group inline-flex items-center gap-1 hover:underline">
          配料与营养来源
          <ChevronDown
            className="size-3.5 group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p>
            {item.ingredients.length
              ? item.ingredients.join("、")
              : "配料待核对"}
          </p>
          <p>{item.scope}</p>
          {safeExternalURL(item.source.url) && (
            <a
              href={item.source.url}
              className="underline"
              target="_blank"
              rel="noreferrer"
            >
              {item.source.name} · {item.source.version}
            </a>
          )}
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
