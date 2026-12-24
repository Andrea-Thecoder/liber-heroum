# Email di Supabase

Da incollare in Supabase, in **Authentication › Emails › Templates**. Supabase non legge questi file da solo: dopo una modifica vanno incollati di nuovo.

| Template in Supabase | Oggetto                                        | File                     |
| -------------------- | ---------------------------------------------- | ------------------------ |
| Confirm sign up      | Conferma la tua email · Liber Heroum           | `conferma-email.html`    |
| Reset password       | Scegli una nuova password · Liber Heroum       | `recupero-password.html` |
| Change email address | Conferma il cambio di indirizzo · Liber Heroum | `cambio-email.html`      |

I link usano **Site URL** (**Authentication › URL Configuration**): `http://localhost:5173` in locale, l'indirizzo del sito online.
