# CONTEXT — HealthCore
**Hito 2: Fundamentos de Programación**

## Empresa
HealthCore es una red de atención ambulatoria que opera 12 clínicas en Estados Unidos (Texas, Florida, Georgia) y Reino Unido (Londres, Mánchester). Procesa ~600 visitas de pacientes por semana y emplea a más de 200 personas.

## Rol
Junior AI Engineer — HealthCore Digital. Responsable de construir la lógica principal de procesamiento de datos para el dashboard interno de operaciones.

## Problemas que resuelve este proyecto
- **Tom Callahan (Revenue Cycle):** calcula manualmente tasas de denegación desde CSVs
- **Marcus Reid (Clínico):** no tiene forma de estimar ingresos perdidos por no-shows
- **Diane Foster (Personas):** lleva horas CME en una hoja de cálculo sin alertas

## Entidades principales

### Claim
Solicitud de facturación enviada a un payer de seguros después de una visita.
- `claimId` — formato CLM-XXXXXX
- `patientId` — formato HC-XXXXXX (6 caracteres alfanuméricos)
- `locationId` — ID de clínica conocida
- `claimAmount` — debe ser > 0
- `submissionDate` — no puede ser fecha futura
- `status` — submitted | approved | denied | pending | appealed
- `denialReason` — requerido si status === "denied"

### Appointment
Visita de paciente programada en una clínica.
- `scheduledTime` — formato HH:MM (24 horas)
- `locationId` — debe coincidir con clínica conocida
- `noShowReason` — recomendado si status === "no_show"
- `status` — scheduled | confirmed | completed | no_show | cancelled

### Clinician
Miembro del personal clínico con licencia.
- `cmeHoursRequired` — debe ser >= 0
- `cmeHoursLogged` — debe ser >= 0
- `licenceExpiryDate` — fechas pasadas se marcan como vencidas
- `role` — physician | nurse_practitioner | nurse | medical_assistant

### Location
Clínica de HealthCore con tarifas promedio por tipo de servicio.
- `averageConsultationFee` — Record<ServiceType, number> en USD
- `country` — US | UK

## Reglas de negocio

| Regla | Valor | Fuente |
|---|---|---|
| Tasa de denegación — benchmark industria | 8% | Tom Callahan |
| Tasa de no-show — umbral de alerta | 20% | Marcus Reid |
| CME Physician | 40 horas/año | Diane Foster |
| CME Nurse Practitioner | 30 horas/año | Diane Foster |
| CME "at_risk" — rezago máximo | 15 puntos porcentuales | Diane Foster |
| Alerta licencia — primera advertencia | 90 días antes | Diane Foster |
| Alerta licencia — urgente | 30 días antes | Diane Foster |

## Estructura del proyecto
src/
├── types/
│   └── models.ts          # Interfaces y tipos
├── utils/
│   ├── collections.ts     # Filtrado, ordenamiento, agrupación
│   ├── search.ts          # Búsqueda lineal y binaria
│   ├── transformations.ts # Agregaciones y reportes
│   └── validations.ts     # Validaciones de negocio
└── index.ts               # Punto de entrada y pruebas