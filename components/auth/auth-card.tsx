import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Centred, width-limited card shared by the login and sign-up pages. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 md:px-8">
      <Card className="w-full max-w-md md:py-10">
        <CardHeader className="gap-2 md:px-10">
          <CardTitle className="text-2xl font-bold tracking-tight md:text-3xl">
            {title}
          </CardTitle>
          <CardDescription className="text-base">{description}</CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">{children}</CardContent>
        {footer ? (
          <CardFooter className="justify-center text-base md:px-10">
            {footer}
          </CardFooter>
        ) : null}
      </Card>
    </main>
  );
}
