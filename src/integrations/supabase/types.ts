export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      cards: {
        Row: {
          created_at: string
          draw_id: string | null
          id: string
          name: string
          numbers: number[]
          participant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draw_id?: string | null
          id?: string
          name: string
          numbers: number[]
          participant_id?: string | null
        }
        Update: {
          created_at?: string
          draw_id?: string | null
          id?: string
          name?: string
          numbers?: number[]
          participant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cards_draw_id_fkey"
            columns: ["draw_id"]
            isOneToOne: false
            referencedRelation: "inappi_draws"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "inappi_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      game_state: {
        Row: {
          draw_id: string | null
          id: number
          numbers: number[]
          round: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          draw_id?: string | null
          id?: number
          numbers?: number[]
          round?: number
          updated_at?: string
        }
        Update: {
          draw_id?: string | null
          id?: number
          numbers?: number[]
          round?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_state_draw_id_fkey"
            columns: ["draw_id"]
            isOneToOne: false
            referencedRelation: "inappi_draws"
            referencedColumns: ["id"]
          },
        ]
      }
      inappi_draws: {
        Row: {
          allow_multiple_winners: boolean
          created_at: string
          id: string
          prize_title: string
          status: string
          title: string
          updated_at: string
          winner_limit: number
          winning_rule: string
        }
        ComputedFields: never
        Insert: {
          allow_multiple_winners?: boolean
          created_at?: string
          id?: string
          prize_title: string
          status?: string
          title: string
          updated_at?: string
          winner_limit?: number
          winning_rule: string
        }
        Update: {
          allow_multiple_winners?: boolean
          created_at?: string
          id?: string
          prize_title?: string
          status?: string
          title?: string
          updated_at?: string
          winner_limit?: number
          winning_rule?: string
        }
        Relationships: []
      }
      inappi_participants: {
        Row: {
          address: string
          auth_user_id: string
          created_at: string
          full_name: string
          guardian_consent_at: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          is_minor: boolean
          phone: string
          privacy_consent_at: string
          privacy_policy_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          auth_user_id: string
          created_at?: string
          full_name: string
          guardian_consent_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          is_minor?: boolean
          phone: string
          privacy_consent_at: string
          privacy_policy_version?: string
          updated_at?: string
        }
        Update: {
          address?: string
          auth_user_id?: string
          created_at?: string
          full_name?: string
          guardian_consent_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          is_minor?: boolean
          phone?: string
          privacy_consent_at?: string
          privacy_policy_version?: string
          updated_at?: string
        }
        Relationships: []
      }
      inappi_participations: {
        Row: {
          created_at: string
          draw_id: string
          id: string
          participant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draw_id: string
          id?: string
          participant_id: string
        }
        Update: {
          created_at?: string
          draw_id?: string
          id?: string
          participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inappi_participations_draw_id_fkey"
            columns: ["draw_id"]
            isOneToOne: false
            referencedRelation: "inappi_draws"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inappi_participations_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "inappi_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      inappi_draw_number: { Args: { p_draw_id: string }; Returns: number }
      inappi_join_draw: { Args: { p_draw_id: string }; Returns: string }
      inappi_register_participant: {
        Args: {
          p_address: string
          p_full_name: string
          p_guardian_consent?: boolean
          p_guardian_name?: string
          p_guardian_phone?: string
          p_is_minor: boolean
          p_phone: string
          p_privacy_consent?: boolean
        }
        Returns: string
      }
      inappi_reset_draw: { Args: { p_draw_id: string }; Returns: undefined }
      inappi_save_draw: {
        Args: {
          p_allow_multiple_winners?: boolean
          p_draw_id?: string
          p_prize_title?: string
          p_status?: string
          p_title?: string
          p_winner_limit?: number
          p_winning_rule?: string
        }
        Returns: string
      }
      inappi_undo_number: { Args: { p_draw_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
