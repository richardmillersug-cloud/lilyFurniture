import { redirect } from "next/navigation";

/** App entry redirects to the login landing page. */
export default function HomePage() {
  redirect("/login");
}
