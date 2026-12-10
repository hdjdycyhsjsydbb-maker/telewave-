import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function SetupEmpty({
  title,
  description,
  href,
  action,
}: {
  title: string
  description: string
  href: string
  action: string
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="flex max-w-md flex-col gap-1">
          <h2 className="text-lg font-medium text-balance">{title}</h2>
          <p className="text-sm text-muted-foreground text-pretty">{description}</p>
        </div>
        <Link href={href} className={buttonVariants()}>
          {action}
        </Link>
      </CardContent>
    </Card>
  )
}
