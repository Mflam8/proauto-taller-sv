# Cierre de PROAUTO — reglas pendientes de implementar antes de publicar

La vista de ejemplo es simulada. Los reportes actuales son referencia de conciliación, no una plantilla. El corte usa la fecha de El Salvador.

- Qué se hizo: cada trabajo con su orden y estado al cierre. La actividad posterior no reescribe el estado histórico.
- Qué se compró: concepto, proveedor, comprobante, vínculo con la orden si existe, método y estado. Separar fecha y monto de compra de fecha y monto pagado; un abono no es otra compra. La etiqueta es «Compra al crédito» y muestra «Fecha estimada de pago», calculada por defecto 30 días calendario después de la fecha de compra. No confundir la estimación con un pago efectuado.
- Qué entró y salió: facturas emitidas, cobros por fecha real de pago, y pagos a proveedores por fecha real de desembolso. Registrar cobros sin vehículo con referencia independiente y sin duplicarlos si se vinculan después. No mostrar la diferencia como ganancia ni saldo en caja.
- Cómo quedó reportado: guardar copia de los datos, fecha, folio, versión y usuario confirmado por el sistema. Mostrar pendientes y separar consulta provisional de cierre definitivo.
- Protección del lado del servidor: el navegador no escribe cierres ni decide quién puede cerrarlos. Verificar el rol en cada operación; permitir borrador a caja, cierre a personas autorizadas, ajuste posterior a gerencia, lectura según funciones. Prohibir edición y borrado directos de cierres y de su historial para los roles de la app. No sobrescribir ni recalcular la copia histórica a partir de los datos actuales.
- Correcciones: añadir un ajuste con referencia al original, usuario, fecha, motivo y datos antes/después. Conservar original y versión nueva. Revisar con Marion permisos definitivos, respaldo externo y restauración; no prometer invariabilidad frente a un administrador de infraestructura sin controles independientes.
- Sin internet: distinguir guardado en el equipo, pendiente y confirmado. Consultas sin conexión son provisionales. Para cerrar exigir conexión, validar el lote local y detectar otros equipos con movimientos pendientes cuando sea posible; definir política operativa de corte para dispositivos que no se pueden consultar. No enviar borradores como cierre definitivo.
- Envío: lectura y descarga desde la copia cerrada persistida; registrar versión, destino, usuario, momento y confirmación o error. Reintentos con referencia única. No registrar un simple botón de compartir como envío confirmado.

## Aceptación antes de que Yanira dependa del sistema
1. Registrar un trabajo, una compra al crédito, su abono en otro día y un cobro sin vehículo. Verificar que cada evento aparece en la fecha y bloque correctos.
2. Interrumpir conexión antes de un cobro y reabrir la app. Al reconectar, comprobar que aparece una sola vez y que se informa si no se pudo guardar en el equipo.
3. Cerrar y comprobar que manipular los controles o usar directamente la API con un usuario de caja no permite modificar, borrar ni sobrescribir el cierre. Repetir con dos cierres simultáneos del mismo día y no generar dos originales.
4. Registrar ajuste autorizado y comprobar que el original mantiene exactamente sus datos y puede descargarse. Probar un usuario sin permisos y recuperar una copia de respaldo.
5. Simular error de envío y reintento; comprobar que no se marca enviado hasta que el servicio lo confirme. Verificar el reporte en teléfono y con los permisos reales de Yanira.
