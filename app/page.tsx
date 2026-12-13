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
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 md:px-8">
      <Card className="w-full max-w-md text-center md:max-w-lg md:gap-8 md:py-10">
        <CardHeader className="gap-3 md:px-10">
          <CardTitle className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            CPSS Prep
          </CardTitle>
          <CardDescription className="text-base md:text-lg">
            Shari&apos;ah Standards, made easy to revise
          </CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">
          <Button size="lg" className="h-12 w-full text-base">
            Start learning
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
