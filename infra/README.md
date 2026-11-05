# Infraestructura AWS

Aplicación CDK v2 en TypeScript estricto, con dos stacks independientes:

- **`Aqpv-<stage>-Frontend`**: S3 privado, CloudFront con OAC, HTTPS y cabeceras de
  seguridad. El script de despliegue publica `dist/` e invalida la caché después
  del despliegue CDK.
- **`Aqpv-<stage>-Backend`**: SQS Standard, DLQ, bucket privado para respuestas,
  alarmas de antigüedad y DLQ, y una HTTP API con integración directa de
  `POST /submissions` a SQS, sin endpoint habilitado ni stage. No recoge respuestas
  todavía.

El consumidor Lambda queda como **TODO**: aún no se decide entre código empaquetado
y una imagen. No hay contenedor de ejemplo ni una función que descarte mensajes.
La publicación del frontend no crea Lambdas auxiliares.

`infra/` es un proyecto pnpm independiente: tiene su propio `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml` y `.nvmrc`. No forma parte del workspace de
la web ni comparte su configuración de pnpm. Instalar dependencias en la raíz no
instala las de infraestructura.

## Región y cuenta

El frontend usa **N. Virginia (`us-east-1`)** y el backend usa **Irlanda
(`eu-west-1`)** por defecto. Las regiones se configuran por separado mediante los
contextos CDK `frontendRegion` y `backendRegion`, o las variables de los scripts
`FRONTEND_AWS_REGION` y `BACKEND_AWS_REGION`. La cuenta sigue siendo configurable;
el destino previsto es `354657266750`, indicado como variable de GitHub.

CloudFront usa una red global de puntos de presencia; no obliga a alojar S3 ni el
backend en Virginia. El contenido cacheado se sirve desde esa red, mientras que los
fallos de caché llegan al origen regional. Como el test calcula localmente y el
backend será asíncrono, la latencia regional no está en el camino del cálculo.
Fuentes: [red de CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/LocationsOfEdgeServers.html)
y [OAC para S3](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html).

Las excepciones regionales son el certificado ACM de un **dominio propio** y una
WAF ACL con scope **CloudFront**, que deben existir en `us-east-1`:
[certificados](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html),
[WAF](https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works-resources.html).
En `prod` se sirve **https://votamejor.es**, con `www.votamejor.es` redirigido al
dominio principal. El stack importa la zona pública existente
`Z097036519MNOUJ2C5FNY` por sus atributos, sin búsquedas AWS ni crear otra zona.
CDK crea el certificado ACM con validación DNS y los registros alias A/AAAA de
ambos nombres hacia la misma distribución. Una CloudFront Function redirige
`www` conservando ruta y parámetros, también para `/assets/*`.

Los valores de producción están en `infra/cdk.json` (`productionDomainName` y
`productionHostedZoneId`); solo se aplican a `stage=prod`. Otros stages conservan
el dominio `*.cloudfront.net`. Se puede configurar otro dominio con los contextos
`domainName` y `hostedZoneId`, siempre juntos. Con dominio propio el frontend debe
estar en `us-east-1`, donde se crea el certificado. La zona se referencia, no pasa
a ser propiedad del stack: no se modifican sus registros NS/SOA ni se elimina al
borrar el stack. Fuentes: [importar una zona existente](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_route53.HostedZoneAttributes.html)
y [HTTPS en CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html).

No se crea WAF. Se puede asociar una ACL global existente con
`-c webAclArn=arn:aws:wafv2:us-east-1:123456789012:global/webacl/...`.

La cuenta se toma de `-c account=...` o de `CDK_DEFAULT_ACCOUNT` (resuelto por CDK
según las credenciales). No hay cuentas ni roles de despliegue fijados en código.
La síntesis también funciona sin credenciales ni cuenta real, sin búsquedas AWS.

Cambiar región, cuenta o stage crea otro destino; no migra buckets, colas ni datos.

## Comprobación local

Desde la raíz, con Node 24 y pnpm 11 o superior:

```sh
pnpm install --frozen-lockfile
pnpm check
cd infra
pnpm install --frozen-lockfile
pnpm check
```

`pnpm check` en la raíz construye `dist/`. Dentro de `infra/`, compila, ejecuta
tests de las plantillas y sintetiza en `infra/cdk.out/`, sin desplegar recursos ni
consultar AWS. Ni los tests ni la síntesis necesitan `dist/`; la publicación de la
web sí. No se usan Docker ni una imagen del backend.

Ejemplo de síntesis con el backend en España y una cuenta explícita, desde `infra/`:

```sh
pnpm synth -c account=354657266750 -c frontendRegion=us-east-1 -c backendRegion=eu-south-2 -c stage=prod
```

## Despliegue local o desde GitHub

El workflow construye sin acceso AWS y después asume el rol existente por OIDC,
despliega CDK y sube la web a S3. Configuración detallada de OIDC, creación del rol y primer despliegue en
[First AWS deployment](../docs/aws-oidc-setup.md); operación y costes en
[Despliegue](../docs/deployment.md). El frontend y el backend tienen pasos de
despliegue separados, con el backend deshabilitado por defecto.

Con las dependencias de ambos proyectos instaladas y un perfil ya configurado,
desde la raíz (estos comandos de despliegue modifican AWS):

```sh
export AWS_ACCOUNT_ID=354657266750
export FRONTEND_AWS_REGION=us-east-1
export BACKEND_AWS_REGION=eu-west-1
export DEPLOY_STAGE=prod
bash infra/scripts/build.sh
export AWS_PROFILE=aqpv-deploy
bash infra/scripts/deploy.sh frontend
bash infra/scripts/publish-frontend.sh
```

Preparar bootstrap en Virginia para el frontend e Irlanda cuando se active el
backend. `deploy.sh backend` despliega solo la base del backend. Los outputs indican
la URL de CloudFront, su distribución, el bucket de la web, las colas, el bucket de
respuestas, el ID de API y el estado pendiente del consumidor. No hay URL pública
de recogida. Se puede desplegar solo el stack frontend o backend por su nombre.

Los buckets y las colas se conservan al eliminar los stacks. Los assets antiguos
tampoco se purgan automáticamente, para que una sesión abierta siga encontrando
sus ficheros con hash; habrá que gestionar su limpieza. La caché de `/assets/*`
dura un año en CloudFront; HTML y JSON no se cachean allí. Los navegadores revalidan
el contenido mediante `Cache-Control`. Los errores de datos o de assets siguen
siendo errores HTTP: no se sustituyen por `index.html`.

Direcciones limpias: una CloudFront Function (`lib/clean-urls.ts`) en las peticiones de
páginas sirve `/carpeta/` como `/carpeta/index.html` y redirige (301) `/carpeta/index.html`
y `/carpeta` a `/carpeta/`, conservando la query. Los ficheros con extensión pasan tal cual.

## Backend pendiente

Antes de habilitar la entrada de respuestas:

1. Implementar el consumidor Lambda (código o imagen), validar el esquema y las
   versiones del test y escribir de forma idempotente por `submissionId` en S3.
2. Añadir permisos mínimos de consumo de SQS y escritura en S3, límites de
   concurrencia, fallos parciales de lote y un timeout compatible con la visibilidad
   de SQS (actualmente tres minutos).
3. Habilitar stage y endpoint para la integración ya definida de
   `POST /submissions` → SQS (`MessageBody` usa `$request.body`), con throttling y
   CORS para los orígenes autorizados. CORS no impide llamadas ajenas al navegador.
4. Definir consentimiento, retención, protección frente a abuso y validación antes
   de activar la recogida. El límite de mensaje es 32 KiB; la validación semántica
   no la hace esta infraestructura. No registrar respuestas ni IPs en logs.
5. Conectar notificaciones a las alarmas (actualmente sin acciones), configurar logs
   operativos con retención limitada y probar reintentos, duplicados y recuperación
   desde la DLQ. Los mensajes expiran: cuatro días en la cola principal y catorce
   en la DLQ.

No se crean VPC, NAT Gateway, Aurora, Glue ni Athena inicialmente. La transformación
a Parquet y la analítica se añadirán cuando exista una necesidad concreta. Contexto
y objetivos en [la investigación de infraestructura](../docs/infrastructure-research.md).
