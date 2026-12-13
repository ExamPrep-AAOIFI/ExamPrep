import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="gap-3">
          <CardTitle className="text-3xl font-bold tracking-tight sm:text-4xl">
            CPSS Prep
          </CardTitle>
          <CardDescription className="text-base">
            Shari&apos;ah Standards, made easy to revise
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button size="lg" className="h-12 w-full text-base">
            Start learning
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
