export function Notice({
  children,
  tone = "success",
}: {
  children: React.ReactNode;
  tone?: "success" | "error";
}) {
  return <p className={`notice notice-${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}
