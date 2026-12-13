import { TiboverseApp } from "@/components/TiboverseApp";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ add_tibo?: string; auth_error?: string }>;
}) {
  const params = await searchParams;
  const initialAuthError = params.auth_error ?? null;
  const initialAddOpen = params.add_tibo === "1" || Boolean(initialAuthError);

  return (
    <TiboverseApp
      initialAddOpen={initialAddOpen}
      initialAuthError={initialAuthError}
    />
  );
}
