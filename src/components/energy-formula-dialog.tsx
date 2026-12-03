import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const formulas = [
  ["单项食材", "每 100 g 的热量 × 食材可食克数 ÷ 100"],
  ["整份菜谱", "各项食材的热量相加"],
  ["成品每 100 g", "整份热量 ÷ 成品可食总克数 × 100"],
  ["实际食用份量", "成品每 100 g 的热量 × 食用克数 ÷ 100"],
];

export function EnergyFormulaDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          热量公式
        </Button>
      </DialogTrigger>
      <DialogContent className="site-dialog">
        <DialogTitle>热量公式</DialogTitle>
        <DialogDescription>
          菜谱按可食部分估算摄入热量，单位为千卡（kcal）。同样的份量换算也适用于蛋白质、碳水和脂肪。
        </DialogDescription>
        <dl className="grid gap-2 sm:grid-cols-2">
          {formulas.map(([label, formula]) => (
            <div key={label} className="rounded-lg border bg-muted/40 p-3">
              <dt className="font-semibold">{label}</dt>
              <dd className="mt-1 text-muted-foreground">{formula}</dd>
            </div>
          ))}
        </dl>
        <section className="grid gap-1">
          <h3 className="font-semibold">示例：糖醋里脊</h3>
          <p>整份估算为 1075.11 kcal，假设成品可食部分重 600 g。</p>
          <div className="tabular-nums">
            <p>每 100 g：1075.11 ÷ 600 × 100 = 179.185 kcal</p>
            <p>吃 200 g：179.185 × 200 ÷ 100 = 358.37 kcal</p>
          </div>
        </section>
        <section className="grid gap-1 border-t pt-3">
          <h3 className="font-semibold">4/4/9 热量校验</h3>
          <p>蛋白质克数 × 4 + 碳水克数 × 4 + 脂肪克数 × 9。</p>
          <p className="text-muted-foreground">
            仅用于检查来源热量是否需要复核，不替代成分表或标签给出的热量。
          </p>
        </section>
        <p className="text-muted-foreground">
          食材生熟状态须与成分表一致。成品重量不是原料重量的简单相加；重量未知时不推算成品每
          100 g，缺失的营养值不填 0。标签只给每份热量且没有份重时，按每份查看。
        </p>
      </DialogContent>
    </Dialog>
  );
}
