import { RoleSignIn } from "@/components/auth/role-sign-in";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return <RoleSignIn returnToMenu={next === "/menu"} />;
}
