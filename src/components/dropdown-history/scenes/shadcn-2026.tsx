import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/*
 * 2026 — shadcn/ui's Select, exactly as it ships in this project (Base UI
 * primitives, base-nova style). The fruit list is the shadcn docs demo.
 * `alignItemWithTrigger` is left on, so the list opens with the chosen fruit
 * sitting directly over the trigger — the same move as the 1986 Mac pop-up.
 */

const FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "blueberry", label: "Blueberry" },
  { value: "grapes", label: "Grapes" },
  { value: "pineapple", label: "Pineapple" },
];

export const SHADCN_2026_SIZE = { width: 360, height: 300 };

export function Shadcn2026Scene() {
  return (
    <div className="grid size-full place-items-center">
      <div className="flex flex-col gap-2.5">
        <Label htmlFor="lod-fruit">Fruit</Label>
        <Select items={FRUITS} defaultValue="blueberry">
          <SelectTrigger id="lod-fruit" className="w-[180px] bg-white">
            <SelectValue placeholder="Select a fruit" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Fruits</SelectLabel>
              {FRUITS.map((fruit) => (
                <SelectItem key={fruit.value} value={fruit.value}>
                  {fruit.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
