import { redirect } from "next/navigation";

export default function InProgressRedirectPage() {
  redirect("/kanban");
}
