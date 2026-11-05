# Despliegue: GitHub Actions y ejecución local

El workflow [Deploy](../.github/workflows/deploy.yml) se ejecuta automáticamente al
hacer push a `release` o a ramas con el patrón `release_*`, como `release_v.01`.
También permite ejecución manual desde esas ramas. Los pushes a `master` y otras
ramas no lo activan. Tiene dos jobs:

1. **Build**, sin credenciales AWS: instala la web y `infra/` por separado con sus
   lockfiles, construye la web, ejecuta tests y sintetiza CDK sin consultas AWS.
   Verifica las páginas estáticas, sus referencias a JavaScript y CSS, los dos JSON
   de preguntas y los datos y páginas de temas de cada elección publicada. Guarda `dist/` como
   `frontend-<sha>` y `infra/cdk.out/` como `infrastructure-<sha>` durante tres días.
2. **Deploy**, en el environment `prod`: obtiene una sesión temporal por OIDC.
   Descarga ambos artefactos en sus directorios y verifica de nuevo los ficheros de
   la web. **Deploy frontend infrastructure** despliega solo el stack en `us-east-1`.
   Después, **Upload frontend artifacts to S3 and invalidate CloudFront** sube
   assets, datos, HTML de las páginas interiores y finalmente `index.html`, e invalida
   la caché. Otro paso despliega
   el backend en `eu-west-1`, deshabilitado por defecto. Se activa con la variable
   `DEPLOY_BACKEND=true` o la casilla manual `deploy_backend`.

No se reconstruye ni se sintetiza en deploy. Se comprueba que cuenta, regiones y
stage coincidan con el build y que las credenciales pertenezcan a esa cuenta. Si
CDK falla, no se publica la web; si falla la subida de assets o datos, no se
reemplaza el HTML. S3 no ofrece una transacción para toda la publicación: un fallo
parcial puede haber actualizado algunos datos o páginas interiores. No se borran assets antiguos.

CloudFront usa una sola función por petición para combinar la redirección de `www`
con las rutas de las páginas estáticas: `/test/`, `/metodologia/`, `/temas/<tema>/`
y `/<elección>/temas/<tema>/` sirven su propio `index.html`. Las rutas sin barra
final o con `index.html` redirigen a la dirección con barra final, conservando los
parámetros. Los assets y los JSON se sirven sin reescribir su ruta. El build de CI
usa los datos publicados en `public/data/`; no ejecuta la pipeline de datos.

La publicación usa AWS CLI, sin una Lambda de `BucketDeployment`. CDK puede
desplegarse sin contenido. El consumidor de respuestas sigue como TODO y la
recogida permanece deshabilitada.

## Dominio votamejor.es

El despliegue de `prod` usa la zona pública existente `Z097036519MNOUJ2C5FNY`,
configurada en `infra/cdk.json`. No requiere nuevas variables de GitHub. El
registrador debe delegar el dominio a los cuatro nameservers de esa zona antes
del despliegue, para que ACM pueda validar automáticamente el certificado.
Si hay correo u otros servicios, sus registros DNS también deben existir en la
zona antes de cambiar la delegación.

El siguiente despliegue frontend crea el certificado ACM en `us-east-1`, añade
`votamejor.es` y `www.votamejor.es` a la distribución existente y crea los cuatro
alias A/AAAA. No hace falta crear manualmente el certificado ni sus registros de
validación. Si ya se crearon alias para esos nombres, hay que reconciliarlos antes
del despliegue: CloudFormation no adopta registros existentes automáticamente.
El certificado debe quedar emitido antes de que CloudFront pueda usarlo; si el
despliegue espera en ACM, comprobar primero la delegación DNS.

`SiteUrl` pasa a ser `https://votamejor.es`; `CloudFrontUrl` conserva la dirección
de AWS para comprobaciones. `www` devuelve una redirección permanente al dominio
principal conservando ruta y parámetros. Tras desplegar y publicar, comprobar:

```sh
curl -I https://votamejor.es/
curl -I 'https://www.votamejor.es/?source=check'
```

El primer comando debe responder con HTTP 200 y el segundo con HTTP 301 y
`Location: https://votamejor.es/?source=check`. Comprobar también que el test carga
sus JSON y assets. El rol de ejecución de CloudFormation necesita permisos para
ACM, los registros de la zona Route 53 y CloudFront Functions; el bootstrap
estándar ya los incluye. No se necesitan permisos directos adicionales para el
rol OIDC si sigue asumiendo el rol de despliegue CDK del bootstrap.

## Acceso AWS con credenciales temporales

Se usa **GitHub OIDC → STS AssumeRoleWithWebIdentity** mediante la acción oficial
`aws-actions/configure-aws-credentials`, sin claves AWS permanentes en GitHub.
Solo deploy tiene `id-token: write`; solicita una sesión de una hora. Las acciones
están fijadas por SHA y checkout no conserva credenciales Git. Fuentes:
[GitHub OIDC para AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)
y [acción oficial de AWS](https://github.com/aws-actions/configure-aws-credentials).

La guía detallada [First AWS deployment: GitHub OIDC setup](aws-oidc-setup.md)
explica cómo crear el proveedor OIDC y el rol `aqpv-github-deploy` en la cuenta
`354657266750`, preparar bootstrap, obtener los outputs y asignar permisos acotados.
Incluye instrucciones de consola, JSON de confianza y comandos para el primer
despliegue solo del frontend. No se crea un rol desde el propio workflow.

## Variables de GitHub

Definir estas **variables del environment `prod`**, que usan tanto build como deploy:

| Variable | Valor |
|---|---|
| `AWS_ACCOUNT_ID` | Cuenta destino de 12 dígitos; obligatoria |
| `FRONTEND_AWS_REGION` | Opcional; `us-east-1` por defecto |
| `BACKEND_AWS_REGION` | Opcional; `eu-west-1` por defecto |
| `DEPLOY_BACKEND` | Opcional; solo `true` habilita el backend automáticamente |
| `DEPLOY_STAGE` | Opcional; `prod` por defecto |
| `AWS_WEB_ACL_ARN` | Opcional; ARN de WAF ACL global existente en `us-east-1` |

En el environment **`prod`**, definir `AWS_DEPLOY_ROLE_ARN` con el ARN del rol
existente. Los ARN e IDs de cuenta no son contraseñas. No configurar claves AWS
permanentes como secretos de GitHub.

Cuenta, regiones y stage se leen del mismo environment en ambos jobs, al ejecutar
los pasos. Build sigue sin credenciales AWS ni permiso para solicitar tokens OIDC.
Los despliegues se serializan y no se cancela uno que esté en marcha.
GitHub puede reemplazar una ejecución pendiente por otra más reciente dentro del
mismo grupo de concurrencia.

## Ejecutar los mismos pasos localmente

Los scripts Bash no dependen de variables internas de GitHub. Requisitos: Node 24,
pnpm 11 o superior (el workflow fija 12.10.1), Bash 4 o superior y AWS CLI v2 para
desplegar. Desde la raíz:

```sh
pnpm install --frozen-lockfile
cd infra
pnpm install --frozen-lockfile
cd ..

export AWS_ACCOUNT_ID=354657266750
export FRONTEND_AWS_REGION=us-east-1
export BACKEND_AWS_REGION=eu-west-1
export DEPLOY_STAGE=prod
bash infra/scripts/build.sh
```

El build no necesita credenciales AWS. Para desplegar esos artefactos, configurar
un perfil de IAM Identity Center/SSO o uno que asuma el rol de despliegue desde una
identidad ya autenticada. Ejemplo con perfil SSO:

```sh
aws sso login --profile aqpv-deploy
export AWS_PROFILE=aqpv-deploy
bash infra/scripts/deploy.sh frontend
bash infra/scripts/publish-frontend.sh
```

Para desplegar la base del backend explícitamente, usar `bash infra/scripts/deploy.sh backend`
tras preparar bootstrap y permisos en Irlanda. Este comando no publica la web.

El perfil local necesita su propia autorización: la confianza OIDC de GitHub no
autoriza a un usuario local. El script usa el perfil o sesión proporcionados y
comprueba la cuenta; no asume otro rol por su cuenta. Evitar publicar código local
no revisado con credenciales de producción.

El YAML es específico de GitHub, pero los scripts son portables. `act` puede
emular parte del workflow mediante Docker; no reproduce completamente OIDC,
permisos, environments o concurrencia. Por eso la vía local usa los scripts y una
sesión AWS local. Ver [limitaciones de act](https://nektosact.com/not_supported.html).

## Coste

Tarifas consultadas el 18 de octubre de 2026: runners estándar gratuitos para
repositorios públicos; los privados tienen una cuota según el plan. GitHub Free
incluye 2.000 minutos/mes y 500 MB de artefactos. Linux de dos núcleos fuera de cuota
cuesta **0,006 USD/minuto**: diez minutos facturables serían **0,06 USD**, más
almacenamiento si se supera la cuota. Cada job redondea sus minutos hacia arriba.
Fuentes: [facturación](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
y [tarifas](https://docs.github.com/en/billing/reference/actions-runner-pricing).

La retención corta limita el almacenamiento acumulado. Esperar a CloudFormation y
CloudFront también consume minutos. AWS cobra sus recursos y operaciones aparte,
tanto si se despliega desde GitHub como desde la máquina local. GitHub aporta un
entorno limpio y un registro compartido; ejecutar localmente permite iterar sin
mantener un runner propio.
