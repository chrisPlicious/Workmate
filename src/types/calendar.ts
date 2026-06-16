export type CalendarEventType = 'legal_holiday' | 'special_holiday' | 'corporate_event' | 'payday'

export interface CalendarEvent {
  id: string
  holiday_date: string
  name: string
  event_type: CalendarEventType
  description: string | null
  is_recurring: boolean
  is_tentative: boolean
  created_at: string
}
