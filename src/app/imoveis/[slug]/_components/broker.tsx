import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  CardContent,
  initials,
  WhatsappIcon,
} from '@cbrl/design'

type Props = {
  name: string
  role: string
  creci: string
  whatsappUrl: string
  avatar: string | null
}

export function Broker({ name, role, creci, whatsappUrl, avatar }: Props) {
  return (
    <Card>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-center gap-4">
          <Avatar size="lg">
            {avatar ? <AvatarImage src={avatar} alt={name} /> : null}
            <AvatarFallback>{initials(name, null)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs">{role}</p>
            <h3 className="text-body truncate font-semibold tracking-tight">{name}</h3>
            <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">{creci}</p>
          </div>
        </div>

        <Button asChild variant="outline" className="mt-5 w-full">
          <a href={whatsappUrl} target="_blank" rel="noreferrer">
            <WhatsappIcon />
            Falar no WhatsApp
          </a>
        </Button>
      </CardContent>
    </Card>
  )
}
