export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      accounts: {
        Row: {
          archived_at: string | null;
          bank: string | null;
          created_at: string;
          id: string;
          is_default: boolean;
          kind: string;
          name: string;
          opening_balance_cents: number;
          opening_on: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          bank?: string | null;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          kind?: string;
          name: string;
          opening_balance_cents?: number;
          opening_on?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          archived_at?: string | null;
          bank?: string | null;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          kind?: string;
          name?: string;
          opening_balance_cents?: number;
          opening_on?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "accounts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      appointment_calendar_events: {
        Row: {
          appointment_id: string | null;
          attempts: number;
          connection_id: string;
          created_at: string;
          etag: string | null;
          external_event_id: string | null;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          pending: boolean;
          revision: number;
          synced_at: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          attempts?: number;
          connection_id: string;
          created_at?: string;
          etag?: string | null;
          external_event_id?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          pending?: boolean;
          revision?: number;
          synced_at?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          appointment_id?: string | null;
          attempts?: number;
          connection_id?: string;
          created_at?: string;
          etag?: string | null;
          external_event_id?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          pending?: boolean;
          revision?: number;
          synced_at?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_calendar_events_workspace_id_appointment_id_fkey";
            columns: ["workspace_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointment_calendar_events_workspace_id_connection_id_fkey";
            columns: ["workspace_id", "connection_id"];
            isOneToOne: false;
            referencedRelation: "calendar_connections";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointment_calendar_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      appointment_series: {
        Row: {
          created_at: string;
          id: string;
          interval_weeks: number;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          interval_weeks: number;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          interval_weeks?: number;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_series_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          account_id: string | null;
          channel_id: string | null;
          created_at: string;
          ends_at: string;
          expected_payment_on: string | null;
          fee_bps: number;
          fee_cents: number;
          fee_fixed_cents: number;
          id: string;
          kind: Database["public"]["Enums"]["service_kind"];
          modality: Database["public"]["Enums"]["appointment_modality"];
          net_cents: number | null;
          notes: string | null;
          office_id: string | null;
          package_id: string | null;
          paid_at: string | null;
          patient_id: string | null;
          payout_days: number;
          price_cents: number;
          reconciled_at: string | null;
          series_id: string | null;
          service_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["appointment_status"];
          title: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          channel_id?: string | null;
          created_at?: string;
          ends_at: string;
          expected_payment_on?: string | null;
          fee_bps?: number;
          fee_cents?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          modality?: Database["public"]["Enums"]["appointment_modality"];
          net_cents?: never;
          notes?: string | null;
          office_id?: string | null;
          package_id?: string | null;
          paid_at?: string | null;
          patient_id?: string | null;
          payout_days?: number;
          price_cents: number;
          reconciled_at?: string | null;
          series_id?: string | null;
          service_id?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          title?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string | null;
          channel_id?: string | null;
          created_at?: string;
          ends_at?: string;
          expected_payment_on?: string | null;
          fee_bps?: number;
          fee_cents?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          modality?: Database["public"]["Enums"]["appointment_modality"];
          net_cents?: never;
          notes?: string | null;
          office_id?: string | null;
          package_id?: string | null;
          paid_at?: string | null;
          patient_id?: string | null;
          payout_days?: number;
          price_cents?: number;
          reconciled_at?: string | null;
          series_id?: string | null;
          service_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          title?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_account_fk";
            columns: ["workspace_id", "account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_package_fk";
            columns: ["workspace_id", "package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_series_fk";
            columns: ["workspace_id", "series_id"];
            isOneToOne: false;
            referencedRelation: "appointment_series";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_workspace_id_channel_id_fkey";
            columns: ["workspace_id", "channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_workspace_id_office_id_fkey";
            columns: ["workspace_id", "office_id"];
            isOneToOne: false;
            referencedRelation: "offices";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_workspace_id_patient_id_fkey";
            columns: ["workspace_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "appointments_workspace_id_service_id_fkey";
            columns: ["workspace_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          changed_fields: string[] | null;
          id: number;
          occurred_at: string;
          record_id: string;
          table_name: string;
          workspace_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          id?: never;
          occurred_at?: string;
          record_id: string;
          table_name: string;
          workspace_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          id?: never;
          occurred_at?: string;
          record_id?: string;
          table_name?: string;
          workspace_id?: string | null;
        };
        Relationships: [];
      };
      calendar_connections: {
        Row: {
          access_token_encrypted: string | null;
          access_token_expires_at: string | null;
          account_email: string | null;
          busy_enabled: boolean;
          created_at: string;
          external_calendar_id: string | null;
          granted_scopes: string[];
          id: string;
          last_error: string | null;
          last_synced_at: string | null;
          provider: Database["public"]["Enums"]["calendar_provider"];
          push_enabled: boolean;
          refresh_token_encrypted: string;
          status: Database["public"]["Enums"]["calendar_connection_status"];
          title_mode: Database["public"]["Enums"]["calendar_title_mode"];
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_token_encrypted?: string | null;
          access_token_expires_at?: string | null;
          account_email?: string | null;
          busy_enabled?: boolean;
          created_at?: string;
          external_calendar_id?: string | null;
          granted_scopes?: string[];
          id?: string;
          last_error?: string | null;
          last_synced_at?: string | null;
          provider: Database["public"]["Enums"]["calendar_provider"];
          push_enabled?: boolean;
          refresh_token_encrypted: string;
          status?: Database["public"]["Enums"]["calendar_connection_status"];
          title_mode?: Database["public"]["Enums"]["calendar_title_mode"];
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          access_token_encrypted?: string | null;
          access_token_expires_at?: string | null;
          account_email?: string | null;
          busy_enabled?: boolean;
          created_at?: string;
          external_calendar_id?: string | null;
          granted_scopes?: string[];
          id?: string;
          last_error?: string | null;
          last_synced_at?: string | null;
          provider?: Database["public"]["Enums"]["calendar_provider"];
          push_enabled?: boolean;
          refresh_token_encrypted?: string;
          status?: Database["public"]["Enums"]["calendar_connection_status"];
          title_mode?: Database["public"]["Enums"]["calendar_title_mode"];
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_connections_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_entries: {
        Row: {
          account_id: string | null;
          amount_cents: number;
          category: string | null;
          created_at: string;
          description: string | null;
          direction: string;
          id: string;
          occurred_on: string;
          office_id: string | null;
          reconciled_at: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          amount_cents: number;
          category?: string | null;
          created_at?: string;
          description?: string | null;
          direction: string;
          id?: string;
          occurred_on?: string;
          office_id?: string | null;
          reconciled_at?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string | null;
          amount_cents?: number;
          category?: string | null;
          created_at?: string;
          description?: string | null;
          direction?: string;
          id?: string;
          occurred_on?: string;
          office_id?: string | null;
          reconciled_at?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cash_entries_account_fk";
            columns: ["workspace_id", "account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "cash_entries_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_entries_workspace_id_office_id_fkey";
            columns: ["workspace_id", "office_id"];
            isOneToOne: false;
            referencedRelation: "offices";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      channels: {
        Row: {
          account_id: string | null;
          archived_at: string | null;
          created_at: string;
          fee_bps: number;
          fee_fixed_cents: number;
          id: string;
          kind: Database["public"]["Enums"]["channel_kind"];
          name: string;
          payout_days: number;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          archived_at?: string | null;
          created_at?: string;
          fee_bps?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["channel_kind"];
          name: string;
          payout_days?: number;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string | null;
          archived_at?: string | null;
          created_at?: string;
          fee_bps?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["channel_kind"];
          name?: string;
          payout_days?: number;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channels_account_fk";
            columns: ["workspace_id", "account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "channels_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      costs: {
        Row: {
          amount_cents: number;
          archived_at: string | null;
          created_at: string;
          description: string;
          due_day: number | null;
          id: string;
          kind: Database["public"]["Enums"]["cost_kind"];
          office_id: string | null;
          recurrence: Database["public"]["Enums"]["cost_recurrence"];
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          archived_at?: string | null;
          created_at?: string;
          description: string;
          due_day?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["cost_kind"];
          office_id?: string | null;
          recurrence?: Database["public"]["Enums"]["cost_recurrence"];
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount_cents?: number;
          archived_at?: string | null;
          created_at?: string;
          description?: string;
          due_day?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["cost_kind"];
          office_id?: string | null;
          recurrence?: Database["public"]["Enums"]["cost_recurrence"];
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "costs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "costs_workspace_id_office_id_fkey";
            columns: ["workspace_id", "office_id"];
            isOneToOne: false;
            referencedRelation: "offices";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      offices: {
        Row: {
          address: string | null;
          archived_at: string | null;
          created_at: string;
          hourly_rate_cents: number | null;
          id: string;
          kind: Database["public"]["Enums"]["office_kind"];
          name: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          archived_at?: string | null;
          created_at?: string;
          hourly_rate_cents?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["office_kind"];
          name: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          address?: string | null;
          archived_at?: string | null;
          created_at?: string;
          hourly_rate_cents?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["office_kind"];
          name?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "offices_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      packages: {
        Row: {
          account_id: string | null;
          cancelled_at: string | null;
          channel_id: string | null;
          created_at: string;
          expected_payment_on: string | null;
          fee_bps: number;
          fee_cents: number;
          fee_fixed_cents: number;
          id: string;
          kind: Database["public"]["Enums"]["service_kind"];
          name: string;
          net_cents: number | null;
          notes: string | null;
          office_id: string | null;
          paid_at: string | null;
          patient_id: string | null;
          payout_days: number;
          price_cents: number;
          reconciled_at: string | null;
          service_id: string | null;
          sessions_total: number;
          sold_at: string;
          title: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          cancelled_at?: string | null;
          channel_id?: string | null;
          created_at?: string;
          expected_payment_on?: string | null;
          fee_bps?: number;
          fee_cents?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          name: string;
          net_cents?: never;
          notes?: string | null;
          office_id?: string | null;
          paid_at?: string | null;
          patient_id?: string | null;
          payout_days?: number;
          price_cents: number;
          reconciled_at?: string | null;
          service_id?: string | null;
          sessions_total: number;
          sold_at?: string;
          title?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string | null;
          cancelled_at?: string | null;
          channel_id?: string | null;
          created_at?: string;
          expected_payment_on?: string | null;
          fee_bps?: number;
          fee_cents?: number;
          fee_fixed_cents?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          name?: string;
          net_cents?: never;
          notes?: string | null;
          office_id?: string | null;
          paid_at?: string | null;
          patient_id?: string | null;
          payout_days?: number;
          price_cents?: number;
          reconciled_at?: string | null;
          service_id?: string | null;
          sessions_total?: number;
          sold_at?: string;
          title?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "packages_account_fk";
            columns: ["workspace_id", "account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "packages_workspace_id_channel_id_fkey";
            columns: ["workspace_id", "channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "packages_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "packages_workspace_id_office_id_fkey";
            columns: ["workspace_id", "office_id"];
            isOneToOne: false;
            referencedRelation: "offices";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "packages_workspace_id_patient_id_fkey";
            columns: ["workspace_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "packages_workspace_id_service_id_fkey";
            columns: ["workspace_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      patient_links: {
        Row: {
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["patient_link_kind"];
          label: string;
          patient_id: string;
          updated_at: string;
          url: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["patient_link_kind"];
          label: string;
          patient_id: string;
          updated_at?: string;
          url: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["patient_link_kind"];
          label?: string;
          patient_id?: string;
          updated_at?: string;
          url?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patient_links_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "patient_links_workspace_id_patient_id_fkey";
            columns: ["workspace_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      patient_notes: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          patient_id: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          patient_id: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          patient_id?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patient_notes_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "patient_notes_workspace_id_patient_id_fkey";
            columns: ["workspace_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["workspace_id", "id"];
          },
        ];
      };
      patients: {
        Row: {
          address: string | null;
          archived_at: string | null;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          phone: string | null;
          summary: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          archived_at?: string | null;
          created_at?: string;
          email?: string | null;
          full_name: string;
          id?: string;
          phone?: string | null;
          summary?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          address?: string | null;
          archived_at?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          phone?: string | null;
          summary?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patients_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      professional_profiles: {
        Row: {
          approach: string | null;
          audience: string | null;
          bio: string | null;
          contact_email: string | null;
          council_registration: string | null;
          created_at: string;
          instagram: string | null;
          phone: string | null;
          pix_key: string | null;
          professional_title: string | null;
          specialties: string | null;
          updated_at: string;
          website: string | null;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          approach?: string | null;
          audience?: string | null;
          bio?: string | null;
          contact_email?: string | null;
          council_registration?: string | null;
          created_at?: string;
          instagram?: string | null;
          phone?: string | null;
          pix_key?: string | null;
          professional_title?: string | null;
          specialties?: string | null;
          updated_at?: string;
          website?: string | null;
          workspace_id: string;
        };
        Update: {
          approach?: string | null;
          audience?: string | null;
          bio?: string | null;
          contact_email?: string | null;
          council_registration?: string | null;
          created_at?: string;
          instagram?: string | null;
          phone?: string | null;
          pix_key?: string | null;
          professional_title?: string | null;
          specialties?: string | null;
          updated_at?: string;
          website?: string | null;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "professional_profiles_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: true;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          full_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          full_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          archived_at: string | null;
          created_at: string;
          duration_minutes: number;
          id: string;
          kind: Database["public"]["Enums"]["service_kind"];
          name: string;
          office_id: string | null;
          package_sessions: number | null;
          price_cents: number;
          pricing: Database["public"]["Enums"]["service_pricing"];
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          name: string;
          office_id?: string | null;
          package_sessions?: number | null;
          price_cents: number;
          pricing?: Database["public"]["Enums"]["service_pricing"];
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          kind?: Database["public"]["Enums"]["service_kind"];
          name?: string;
          office_id?: string | null;
          package_sessions?: number | null;
          price_cents?: number;
          pricing?: Database["public"]["Enums"]["service_pricing"];
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "services_office_fk";
            columns: ["workspace_id", "office_id"];
            isOneToOne: false;
            referencedRelation: "offices";
            referencedColumns: ["workspace_id", "id"];
          },
          {
            foreignKeyName: "services_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_members: {
        Row: {
          created_at: string;
          role: Database["public"]["Enums"]["workspace_role"];
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          role?: Database["public"]["Enums"]["workspace_role"];
          user_id: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          role?: Database["public"]["Enums"]["workspace_role"];
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          created_at: string;
          currency: string;
          deleted_at: string | null;
          id: string;
          name: string;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          id?: string;
          name: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          id?: string;
          name?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      appointment_modality: "in_person" | "online";
      appointment_status: "scheduled" | "done" | "no_show" | "cancelled";
      calendar_connection_status: "active" | "needs_reconnect";
      calendar_provider: "google" | "microsoft";
      calendar_title_mode: "generic" | "initials";
      channel_kind: "private" | "platform" | "insurance";
      cost_kind: "fixed" | "variable";
      cost_recurrence: "monthly" | "yearly";
      office_kind: "own" | "hourly" | "virtual";
      patient_link_kind: "document" | "useful";
      service_kind: "session" | "room_rental";
      service_pricing: "per_session" | "per_hour" | "package";
      workspace_role: "owner" | "member";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      appointment_modality: ["in_person", "online"],
      appointment_status: ["scheduled", "done", "no_show", "cancelled"],
      calendar_connection_status: ["active", "needs_reconnect"],
      calendar_provider: ["google", "microsoft"],
      calendar_title_mode: ["generic", "initials"],
      channel_kind: ["private", "platform", "insurance"],
      cost_kind: ["fixed", "variable"],
      cost_recurrence: ["monthly", "yearly"],
      office_kind: ["own", "hourly", "virtual"],
      patient_link_kind: ["document", "useful"],
      service_kind: ["session", "room_rental"],
      service_pricing: ["per_session", "per_hour", "package"],
      workspace_role: ["owner", "member"],
    },
  },
} as const;
