# Infraestructura AWS

Aplicación CDK v2 en TypeScript estricto, con dos stacks independientes:

- **`Aqpv-<stage>-Frontend`**: S3 privado, CloudFront con OAC, HTTPS y cabeceras de
  seguridad. Publica el contenido de `dist/` e invalida la caché al desplegar.
- **`Aqpv-<stage>-Backend`**: SQS Standard, DLQ, bucket privado para respuestas,
  alarmas de antigüedad y DLQ, y una HTTP API con integración directa de
  `POST /submissions` a SQS, sin endpoint habilitado ni stage. No recoge respuestas
  todavía.

El consumidor Lambda queda como **TODO**: aún no se decide entre código empaquetado
y una imagen. No hay contenedor de ejemplo ni una función que descarte mensajes.
Las Lambdas que CDK genera para publicar assets del frontend son proveedores del
despliegue, no el consumidor de respuestas.

`infra/` es un proyecto pnpm independiente: tiene su propio `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml` y `.nvmrc`. No forma parte del workspace de
la web ni comparte su configuración de pnpm. Instalar dependencias en la raíz no
instala las de infraestructura.

## Región y cuenta

La región predeterminada es **Irlanda (`eu-west-1`)**. Se puede elegir **España
(`eu-south-2`)** sin cambiar el código. No se afirma que Irlanda sea más barata para
todos los servicios: el coste depende de peticiones, almacenamiento, transferencia
y, cuando exista, memoria y duración del consumidor. Comparar ambos escenarios con
la [calculadora de AWS](https://calculator.aws/), los precios de
[S3](https://aws.amazon.com/s3/pricing/) y [Lambda](https://aws.amazon.com/lambda/pricing/)
antes de elegir la región de producción.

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
Inicialmente se usa el dominio `*.cloudfront.net` y su certificado administrado.
No se crean certificados, DNS ni WAF. Se puede asociar una ACL global existente con
`-c webAclArn=arn:aws:wafv2:us-east-1:123456789012:global/webacl/...`.
El dominio propio y sus recursos quedan para una ampliación posterior.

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
consultar AWS. Los tests usan una web temporal y no necesitan `dist/`; la síntesis
de la aplicación sí lo necesita. No se usan Docker ni una imagen del backend.

Ejemplo de síntesis para España y una cuenta explícita, desde `infra/`:

```sh
pnpm synth -c account=123456789012 -c region=eu-south-2 -c stage=prod
```

## Despliegue, cuando se configure el acceso

Los siguientes comandos modifican AWS; no se ejecutan como parte de `check`.
Configurar primero las credenciales o un perfil que asuma el futuro rol de
despliegue. CDK usa el sintetizador y los roles estándar de bootstrap; no crea la
relación de confianza del futuro rol de CI. Ese rol necesitará los permisos para
asumir los roles de CDK adecuados. `--role-arn` puede seleccionar el rol de ejecución
de CloudFormation; no sustituye la configuración de credenciales del CLI.

Ejemplo desde la raíz con un perfil ya configurado (sustituir la cuenta):

```sh
pnpm check
cd infra
pnpm cdk bootstrap aws://123456789012/eu-west-1 --profile aqpv-deploy
pnpm cdk diff --all --profile aqpv-deploy -c account=123456789012 -c region=eu-west-1 -c stage=prod
pnpm cdk deploy --all --profile aqpv-deploy -c account=123456789012 -c region=eu-west-1 -c stage=prod
```

No hace falta bootstrap en Virginia para el despliegue inicial. Los outputs indican
la URL de CloudFront, su distribución, el bucket de la web, las colas, el bucket de
respuestas, el ID de API y el estado pendiente del consumidor. No hay URL pública
de recogida. Se puede desplegar solo el stack frontend o backend por su nombre.

Los buckets y las colas se conservan al eliminar los stacks. Los assets antiguos
tampoco se purgan automáticamente, para que una sesión abierta siga encontrando
sus ficheros con hash; habrá que gestionar su limpieza. La caché de `/assets/*`
dura un año en CloudFront; HTML y JSON no se cachean allí. Los navegadores revalidan
el contenido mediante `Cache-Control`. Los errores de datos o de assets siguen
siendo errores HTTP: no se sustituyen por `index.html`.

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
