export enum QueueName {
  NOTIFICATIONS = 'notifications_queue',
  EXPORT = 'data_export_queue',
  OUTBOX = 'outbox_processor_queue'
}

export enum JobName {
  SEND_WHATSAPP = 'send_whatsapp_job',
  SEND_SMS_FALLBACK = 'send_sms_fallback_job',
  GENERATE_PDF = 'generate_pdf_job',
  PROCESS_OUTBOX_EVENT = 'process_outbox_event_job'
}
