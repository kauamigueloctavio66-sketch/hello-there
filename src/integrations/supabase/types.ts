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
          pending_number: number | null
          round: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          draw_id?: string | null
          id?: number
          numbers?: number[]
          pending_number?: number | null
          round?: number
          updated_at?: string
        }
        Update: {
          draw_id?: string | null
          id?: number
          numbers?: number[]
          pending_number?: number | null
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
      inappi_awards: {
        Row: {
          card_id: string
          card_numbers: number[]
          category: string
          created_at: string
          draw_id: string
          drawn_numbers: number[]
          id: string
          participant_id: string
          participant_name: string
          prize_title: string
          public_hidden_at: string | null
          round: number
        }
        ComputedFields: never
        Insert: {
          card_id: string
          card_numbers: number[]
          category: string
          created_at?: string
          draw_id: string
          drawn_numbers: number[]
          id?: string
          participant_id: string
          participant_name: string
          prize_title: string
          public_hidden_at?: string | null
          round: number
        }
        Update: {
          card_id?: string
          card_numbers?: number[]
          category?: string
          created_at?: string
          draw_id?: string
          drawn_numbers?: number[]
          id?: string
          participant_id?: string
          participant_name?: string
          prize_title?: string
          public_hidden_at?: string | null
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "inappi_awards_draw_id_fkey"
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
          category_prizes: Json | null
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
          category_prizes?: Json | null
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
          category_prizes?: Json | null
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
      inappi_participant_credentials: {
        Row: {
          cpf_encrypted: string
          cpf_hash: string
          cpf_last4: string
          created_at: string
          participant_id: string
          recovery_hash: string
        }
        ComputedFields: never
        Insert: {
          cpf_encrypted: string
          cpf_hash: string
          cpf_last4: string
          created_at?: string
          participant_id: string
          recovery_hash: string
        }
        Update: {
          cpf_encrypted?: string
          cpf_hash?: string
          cpf_last4?: string
          created_at?: string
          participant_id?: string
          recovery_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "inappi_participant_credentials_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: true
            referencedRelation: "inappi_participants"
            referencedColumns: ["id"]
          },
        ]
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
      inappi_card_wins: {
        Args: { p_called: number[]; p_card: number[]; p_category: string }
        Returns: boolean
      }
      inappi_clear_public_awards: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      inappi_confirm_award: {
        Args: {
          p_card_id: string
          p_category: string
          p_draw_id: string
          p_round: number
        }
        Returns: string
      }
      inappi_delete_participant: {
        Args: { p_participant_id: string }
        Returns: undefined
      }
      inappi_draw_number: { Args: { p_draw_id: string }; Returns: number }
      inappi_join_draw: { Args: { p_draw_id: string }; Returns: string }
      inappi_join_registered_draw: {
        Args: { p_draw_id: string; p_participant_id: string }
        Returns: string
      }
      inappi_publish_number: { Args: { p_draw_id: string }; Returns: number }
      inappi_redeem_access: {
        Args: {
          p_access_hash: string
          p_cpf_hash: string
          p_replacement_hash: string
        }
        Returns: string
      }
      inappi_register_cpf: {
        Args: {
          p_cpf_encrypted: string
          p_cpf_hash: string
          p_cpf_last4: string
          p_profile: Json
          p_recovery_hash: string
        }
        Returns: string
      }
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
      inappi_save_category_draw: {
        Args: {
          p_draw_id: string
          p_prizes: Json
          p_status: string
          p_title: string
        }
        Returns: string
      }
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
      inappi_search_participants: {
        Args: { p_cpf_hash: string; p_digits: string; p_term: string }
        Returns: {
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
        }[]
        SetofOptions: {
          from: "*"
          to: "inappi_participants"
          isOneToOne: false
          isSetofReturn: true
        }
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
