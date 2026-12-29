---
title: "05.04 — Composants UI clés"
description: "Les composants UI clés de l'Igoristan, LoginForm, ChaoticForm, Dropzone et RandomLoader, et leur rôle dans ce terrain de jeu."
weight: 4
date: 2026-05-20
series: ["igoristan"]
series_order: 4
---

# 05.04&nbsp;—&nbsp;Composants UI clés

> Les composants `src/components/` et leur rôle dans le terrain de jeu.

## Listing

```
src/components/
├── BackToHome.tsx              # bouton de retour à HOME
├── BackToSicily.tsx            # variante
├── Button.tsx                  # button stylisé Tailwind
├── ChaoticForm.tsx             # ⭐ formulaire avec éléments .catch-me-if-you-can
├── Dropzone.tsx                # ⭐ react-dropzone wrapper pour SACRED_UPLOAD
├── ErrorCode.tsx               # composant affichant un code HTTP (utilisé par RANDOM_ERROR)
├── FakeUpload/                 # composant fake d'upload (animation, pas de vrai POST)
├── InternalErrorMsg.tsx        # message d'erreur générique
├── Label.tsx                   # label de formulaire
├── Link.tsx                    # wrapper de <a> avec styles
├── Loading.tsx                 # spinner générique
├── LoginForm.tsx               # ⭐ formulaire login + MFA OTP
├── PlusButton.tsx              # bouton + (corsicamon : ajouter à la collection)
├── RandomBibleVerse.tsx        # verset biblique aléatoire
├── RandomLoader.tsx            # ⭐ loader random
├── UploadPreview.tsx           # preview d'un fichier uploadé
└── XButton.tsx                 # bouton X de fermeture
```

⭐ = composant clé pour les scénarios Ocarina.

## `LoginForm.tsx`

### Architecture

```tsx
const LoginForm: FunctionComponent<LoginFormProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [useOTP, setUseOTP] = useState(false);
  const [otpApiKey, setOtpApiKey] = useState('');
  const [otpResponse, setOtpResponse] = useState<OTPResponse | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const handleSubmit = async (e: FormEvent) => {
    ...
  };
  ...
};
```

| Mode                   | Comportement                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| Sans OTP               | `onLogin({ withMFA: false, password })`&nbsp;→&nbsp;si OK, authentifié                          |
| Avec OTP, étape&nbsp;1 | `onLogin({ withMFA: true, pre: true, password })`&nbsp;→&nbsp;si OK, fetch `/api/otp?_user=<u>` |
| Avec OTP, étape&nbsp;2 | L'utilisateur tape l'OTP, `onLogin({ withMFA: true, password })`&nbsp;→&nbsp;authentifié        |

### `abortControllerRef`

```tsx
const abortControllerRef = useRef<AbortController | null>(null);

useEffect(() => () => abortControllerRef.current?.abort(), []);

...
abortControllerRef.current?.abort();
abortControllerRef.current = new AbortController();

const response = await fetch(`...`, { signal: abortControllerRef.current.signal });
```

→ Annule une requête en cours quand l'utilisateur clique sur «&nbsp;_Send OTP_&nbsp;» deux fois ou quand le composant est unmounted.

### Validation de schema (réponse service OTP)

```tsx
import { OTPResponseSchema } from "@/schemas/OTPResponseSchema";

const parseResult = safeParse(OTPResponseSchema, data);
if (!parseResult.success) {
  setError("Invalid OTP response format");
  return;
}
setOtpResponse(parseResult.output);
```

## `ChaoticForm.tsx`

Ce formulaire a trois façons de mal se comporter&nbsp;:

- toutes les cinq secondes, un bandeau d'erreur peut apparaître sans raison, puis disparaître&nbsp;;
- quand on quitte un champ, il peut être refusé, même s'il est bien rempli&nbsp;;
- à l'envoi, le formulaire entier peut être refusé, avec un message incompréhensible.

Le bandeau et les erreurs de champ portent la classe `.catch-me-if-you-can`.

Côté tests&nbsp;:

1. **`HumanizedDriver`** côté `ocarina-example`&nbsp;: ralentit les saisies, simule frappes/fautes/corrections.
2. **`Watcher` `catch_me_if_you_can_cb`**&nbsp;: détecte les éléments parasites en arrière-plan.

## `Dropzone.tsx`

```tsx
const Dropzone: FunctionComponent<DropzoneProps> = ({ handleKeyDown, getInputProps, getRootProps, isHidden, required, isSingle, title, id }) => {
  const inputProps = getInputProps({ multiple: isSingle ? false : true, required, name: id, id });
  ...
};
```

Ce composant ne fait qu'afficher la zone. C'est `FakeUpload/ImagesDropzone.tsx` qui appelle `useDropzone`, garde les images choisies et les montre avec `UploadPreview`. Rien n'est envoyé&nbsp;: c'est un faux upload.

Côté tests, `tests/scenarios/sacred_upload/upload_files.py` ajoute des images, en supprime, puis clique sur le bouton «&nbsp;_Amen_&nbsp;».

## `RandomLoader.tsx`

```tsx
useEffect(() => {
  const randomDelay = randint(1000, 5000);

  const timer = setTimeout(() => {
    setIsLoaded(true);
  }, randomDelay);

  return () => clearTimeout(timer);
}, []);
```

Il tourne pendant une à cinq secondes, puis affiche un mot doux. La page `RANDOM_LOADERS` en montre 64, et chacun a son propre délai.

## `Loading.tsx` vs `RandomLoader.tsx`

| `Loading`                                     | `RandomLoader`               |
| --------------------------------------------- | ---------------------------- |
| N'affiche rien d'autre qu'une attente         | Laisse la place à un texte   |
| Utilisé par `Dashboard` (waiting `isLoading`) | Utilisé par `RANDOM_LOADERS` |
| Dépend de la page                             | Durée tirée au hasard        |

## `ErrorCode.tsx` + `InternalErrorMsg.tsx`

Ils composent la page d'erreur du site&nbsp;: un grand code (`-404-` ou `500`) et un message. C'est elle que montre l'adresse `random-error`. Côté tests, `ERROR_PAGE_REGEX` la reconnaît à son titre.

## `RandomBibleVerse.tsx`

Composant cosmétique&nbsp;: affiche un verset aléatoire.

## `BackToHome.tsx` /&nbsp;`BackToSicily.tsx`

Liens de retour à la page d'accueil ou d'envoi sur un site sicilien pour éjecter les envahisseurs. ✈️

## `LoginForm`

`tests/scenarios/dashboard/access/happy_paths.py`&nbsp;:

- `open_dashboard_login_page`,
- `verify_dashboard_login_page`,
- `login_without_otp_and_with_retries` (90% succès, jusqu'à 10 retries pour passer la chance),
- `start_to_login_with_otp_and_with_retries`,
- `verify_otp_screen`,
- `type_otp_with_retries`,
- `verify_dashboard_welcome_page`,
- `click_on_go_to_nested_page_btn`,
- `verify_dashboard_protected_page`.

Soit ~9 acts, soit 2 `drive_page` minimum, parfois 3. C'est le cas le plus _complet_ de la suite canonique.
