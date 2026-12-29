"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PREBUILT_BUILDS } from "@/lib/mockData";
import { ArrowLeft, Box, Search } from "lucide-react";

export default function PrebuiltBuilds() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredBuilds = PREBUILT_BUILDS.filter(
    (build) =>
      build.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      build.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <Navbar />
      <main className="flex-1 container mx-auto px-4 md:px-8 py-10 relative z-10">
        <Button variant="ghost" className="mb-6" onClick={() => router.push("/builder")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to 3D Builder
        </Button>

        <div className="mb-8">
          <h1 className="text-3xl font-heading font-bold mb-2">Pre-built PC Selections</h1>
          <p className="text-muted-foreground">
            Pick a curated configuration and open it directly inside the interactive 3D PC Builder.
          </p>
        </div>

        <div className="mb-8 relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search builds by name or category..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBuilds.map((build) => (
            <Card key={build.id} className="overflow-hidden border-white/10 bg-card/70 hover:border-primary/40 transition-all flex flex-col">
              <CardHeader>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <CardTitle className="text-xl">{build.name}</CardTitle>
                    <Badge variant="outline" className="mt-2 capitalize">
                      {build.category}
                    </Badge>
                  </div>
                  <Badge variant="secondary" className="px-3 py-1 text-sm font-mono">
                    ₹{build.totalPrice.toLocaleString("en-IN")}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2 pt-2">
                  {build.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="space-y-2">
                  {build.parts.slice(0, 5).map((part) => (
                    <div key={part.id} className="flex justify-between text-xs gap-2">
                      <span className="text-muted-foreground uppercase w-24 shrink-0">{part.type}</span>
                      <span className="font-medium truncate flex-1">{part.name}</span>
                      <span className="font-bold font-mono shrink-0">
                        ₹{part.price.toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                  {build.parts.length > 5 && (
                    <div className="text-xs text-muted-foreground pt-1">
                      +{build.parts.length - 5} more components
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex gap-2">
                <Button
                  className="w-full gap-1.5"
                  onClick={() => router.push(`/builder?build=${build.id}`)}
                >
                  <Box className="h-4 w-4" /> Customize in 3D
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
