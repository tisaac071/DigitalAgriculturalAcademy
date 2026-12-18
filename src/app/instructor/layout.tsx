import { InstructorSideMenu } from "./instructor-side-menu";

export default function InstructorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="page-content instructor-shell">
    <InstructorSideMenu />
    <main className="instructor-content">{children}</main>
  </div>;
}
