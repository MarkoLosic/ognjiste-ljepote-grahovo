import type { Entry } from "@/lib/club"

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type EventFields = {
  trail_id?: string | null
  title: string
  location: string
  description: string
  starts_local: string
  status: "draft" | "published" | "cancelled"
  registration_open: boolean
  capacity: number | null
}

type RegistrationStatus = "pending" | "approved" | "rejected"

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      club_content: { Row: Entry; Insert: Entry; Update: Partial<Entry>; Relationships: [] }
      club_editors: { Row: {user_id: string}; Insert: {user_id: string}; Update: never; Relationships: [] }
      club_history: {
        Row: {id:number; changed_at:string; actor:string; action:string; resource:string; record_id:string; title:string|null}
        Insert: never; Update: never; Relationships: []
      }
      events: {
        Row: EventFields & { id: string; starts_at: string; approved_count: number }
        Insert: EventFields
        Update: Partial<EventFields>
        Relationships: []
      }
      event_registrations: {
        Row: { id: string; event_id: string; name: string; email: string; status: RegistrationStatus; created_at: string
          joined_waitlist: boolean; approved_at: string | null; reminder_for: string | null
          reminder_sent_at: string | null; reminder_claim: string | null; reminder_retry_at: string | null; reminder_attempts: number
          decision_id: string | null; notification_sent_at: string | null; notification_claim: string | null
          notification_claimed_at: string | null; notification_first_attempt: string | null; approval_withdrawn: boolean
        }
        Insert: never
        Update: { status: RegistrationStatus }
        Relationships: [{
          foreignKeyName: "event_registrations_event_id_fkey"
          columns: ["event_id"]
          isOneToOne: false
          referencedRelation: "events"
          referencedColumns: ["id"]
        }]
      }
      activities: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string
          title?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: { created_at: string; email: string; id: string; message: string; name: string; notification_sent_at: string | null; read_at: string | null; subject: string }
        Insert: { created_at?: string; email: string; id?: string; message: string; name: string; notification_sent_at?: string | null; read_at?: string | null; subject: string }
        Update: { created_at?: string; email?: string; id?: string; message?: string; name?: string; notification_sent_at?: string | null; read_at?: string | null; subject?: string }
        Relationships: []
      }
      page_views: {
        Row: { id: number; path: string; referrer_origin: string | null; session_id: string; viewed_at: string }
        Insert: { id?: number; path: string; referrer_origin?: string | null; session_id: string; viewed_at?: string }
        Update: { id?: number; path?: string; referrer_origin?: string | null; session_id?: string; viewed_at?: string }
        Relationships: []
      }
      gallery_images: {
        Row: {
          position: number
          event_id: string | null
          alt_text: string | null
          category: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string
          seo_description: string | null
          seo_title: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          event_id?: string | null
          position?: number
          alt_text?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url: string
          seo_description?: string | null
          seo_title?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          event_id?: string | null
          position?: number
          alt_text?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string
          seo_description?: string | null
          seo_title?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      upload_tracking: {
        Row: {
          created_at: string
          id: string
          record_id: string
          table_name: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          id?: string
          record_id: string
          table_name: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          id?: string
          record_id?: string
          table_name?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      village_images: {
        Row: {
          created_at: string
          gallery_image_id: string | null
          updated_at: string
          village_name: string
        }
        Insert: {
          created_at?: string
          gallery_image_id?: string | null
          updated_at?: string
          village_name: string
        }
        Update: {
          created_at?: string
          gallery_image_id?: string | null
          updated_at?: string
          village_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_images_gallery_image_id_fkey"
            columns: ["gallery_image_id"]
            isOneToOne: false
            referencedRelation: "gallery_images"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      activities_public: {
        Row: {
          created_at: string | null
          description: string | null
          id: string | null
          image_url: string | null
          title: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      follow_event: {Args: {p_event:string;p_endpoint:string;p_key:string;p_auth:string}; Returns:string}
      unfollow_event: {Args:{p_token:string}; Returns:undefined}
      published_content: { Args: never; Returns: Entry[] }
      request_place: { Args: {p_event_id:string;p_name:string;p_email:string}; Returns: {state:"received"|"closed"|"waitlisted"; receipt?:string} }
      cancel_place: { Args: {p_event_id:string;p_receipt:string}; Returns: boolean }
      register_for_event: {
        Args: { p_event_id: string; p_name: string; p_email: string }
        Returns: "received" | "closed" | "full" | "waitlisted"
      }
      get_uploaded_by_if_admin: {
        Args: { original_uploaded_by: string }
        Returns: string
      }
      is_current_user_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
