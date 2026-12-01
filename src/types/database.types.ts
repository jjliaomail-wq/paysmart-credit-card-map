export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      Users: {
        Row: {
          id: string
          email: string
          username: string | null
          created_at: string
        }
      }
      Cards: {
        Row: {
          id: string
          bank_name: string
          card_name: string
          image_url: string | null
          affiliate_url?: string | null
          is_promoted?: boolean | null
          promo_highlight?: string | null
          created_at: string
        }
      }
      Payment_Methods: {
        Row: {
          id: string
          name: string
          icon_url: string | null
          created_at: string
        }
      }
      // ... Add other table schemas here as needed according to implementation_plan.md
    }
  }
}
