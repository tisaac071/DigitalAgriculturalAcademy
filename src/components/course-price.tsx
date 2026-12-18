import { formatCoursePrice } from "@/lib/format";

type CoursePriceProps = {
  priceCents: number;
  currency: string;
};

export async function CoursePrice({ priceCents, currency }: CoursePriceProps) {
  return <>{await formatCoursePrice(priceCents, currency)}</>;
}
