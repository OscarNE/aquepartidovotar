# Despliegue: GitHub Actions y ejecución local

El workflow [Deploy](../.github/workflows/deploy.yml) se ejecuta automáticamente al
hacer push a `release` o a ramas con el patrón `release_*`, como `release_v.01`.
También permite ejecución manual desde esas ramas. Los pushes a `master` y otras
ramas no lo activan. Tiene dos jobs:

1. **Build**, sin credenciales AWS: instala la web y `infra/` por separado con sus
   lockfiles, construye la web, ejecuta tests y sintetiza CDK sin consultas AWS.
   Guarda `dist/` y `infra/cdk.out/` como artefacto de la ejecución durante tres días.
2. **Deploy**, en el environment `production`: descarga ese artefacto, obtiene una
   sesión temporal del rol existente mediante OIDC y despliega la assembly ya
   sintetizada. Después publica assets, datos y finalmente `index.html`, invalida
   CloudFront y espera a que termine la invalidación.

No se reconstruye ni se sintetiza en deploy. Se comprueba que cuenta, región y
stage coincidan con el build y que las credenciales pertenezcan a esa cuenta. Si
CDK falla, no se publica la web; si falla la subida de assets o datos, no se
reemplaza el HTML. S3 no ofrece una transacción para toda la publicación: un fallo
parcial puede haber actualizado algunos datos. No se borran assets antiguos.

La publicación usa AWS CLI, sin una Lambda de `BucketDeployment`. CDK puede
desplegarse sin contenido. El consumidor de respuestas sigue como TODO y la
recogida permanece deshabilitada.

## Acceso AWS con credenciales temporales

Se usa **GitHub OIDC → STS AssumeRoleWithWebIdentity** mediante la acción oficial
`aws-actions/configure-aws-credentials`, sin claves AWS permanentes en GitHub.
Solo deploy tiene `id-token: write`; solicita una sesión de una hora. Las acciones
están fijadas por SHA y checkout no conserva credenciales Git. Fuentes:
[GitHub OIDC para AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)
y [acción oficial de AWS](https://github.com/aws-actions/configure-aws-credentials).

Configuración inicial, fuera del pipeline habitual:

1. Crear o reutilizar el proveedor OIDC de IAM con URL
   `https://token.actions.githubusercontent.com` y audiencia `sts.amazonaws.com`.
2. Añadir al **rol de despliegue existente** una declaración de confianza como
   [github-trust-policy.example.json](../infra/iam/github-trust-policy.example.json).
   Sustituir `<ACCOUNT_ID>` y verificar propietario, repositorio y environment;
   conservar otras declaraciones que siga necesitando el rol. El workflow no crea
   otro rol ni modifica esta configuración IAM.
3. Verificar el `sub` exacto de GitHub. El ejemplo usa
   `repo:OscarNE/aquepartidovotar:environment:production`. Los repositorios creados
   después del 15 de julio de 2026, o que hayan activado subjects inmutables, pueden
   incluir IDs de propietario y repositorio. Usar en ese caso el valor completo
   documentado por GitHub, sin abrir la confianza a `repo:*`.
4. Crear el environment GitHub **`production`** y limitar sus ramas de despliegue a
   **`release`** y **`release_*`**. El subject de environment no restringe por sí mismo la rama: esa
   regla en GitHub es parte de la configuración de confianza. Se pueden añadir
   revisores según el plan y las preferencias del equipo.
5. Preparar el bootstrap CDK de cuenta/región con una identidad administradora.
   No se hace automáticamente ni se conceden permisos de bootstrap al workflow.
   El rol de CI necesita asumir los roles de deployment y publicación de archivos
   del bootstrap. El rol de ejecución de CloudFormation necesita permisos para
   crear y actualizar ambos stacks; su alcance también forma parte de la frontera
   de seguridad. Ver [bootstrap CDK](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping-env.html).
6. Dar al rol de CI permisos de publicación sobre el bucket frontend y de
   invalidación sobre su distribución, según
   [deployment-policy.example.json](../infra/iam/deployment-policy.example.json).
   Sustituir todos sus placeholders por los outputs reales y la región; adaptar
   los roles si el bootstrap usa otro qualifier. No necesita acceso al bucket de
   respuestas ni permisos para borrar ficheros de la web.

Para obtener los nombres exactos del primer despliegue, se puede desplegar CDK una
vez con la identidad de administración, sin publicar contenido:

```sh
cd infra
pnpm install --frozen-lockfile
pnpm cdk bootstrap aws://123456789012/eu-west-1 --profile aqpv-admin
pnpm cdk deploy --all --profile aqpv-admin \
  -c account=123456789012 -c region=eu-west-1 -c stage=prod
```

`SiteBucketName` y `DistributionId` permiten completar la política acotada. Si el
rol ya está preparado y autorizado, no hace falta ese despliegue inicial adicional.

## Variables de GitHub

Definir estas **variables de repositorio**, disponibles también en build:

| Variable | Valor |
|---|---|
| `AWS_ACCOUNT_ID` | Cuenta destino de 12 dígitos; obligatoria |
| `AWS_REGION` | Opcional; `eu-west-1` por defecto |
| `DEPLOY_STAGE` | Opcional; `prod` por defecto |
| `AWS_WEB_ACL_ARN` | Opcional; ARN de WAF ACL global existente en `us-east-1` |

En el environment **`production`**, definir `AWS_DEPLOY_ROLE_ARN` con el ARN del rol
existente. Los ARN e IDs de cuenta no son contraseñas. No configurar claves AWS
permanentes como secretos de GitHub.

Cuenta, región y stage deben coincidir en ambos jobs; no sobrescribirlos desde el
environment. Los despliegues se serializan y no se cancela uno que esté en marcha.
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

export AWS_ACCOUNT_ID=123456789012
export AWS_REGION=eu-west-1
export DEPLOY_STAGE=prod
bash infra/scripts/build.sh
```

El build no necesita credenciales AWS. Para desplegar esos artefactos, configurar
un perfil de IAM Identity Center/SSO o uno que asuma el rol de despliegue desde una
identidad ya autenticada. Ejemplo con perfil SSO:

```sh
aws sso login --profile aqpv-deploy
export AWS_PROFILE=aqpv-deploy
bash infra/scripts/deploy.sh
```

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
