
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "changelog": {
                  Row: {
                    "body": string,"name": string,"published_at": string | null,"tag_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"name": string,"published_at"?: string | null,"tag_name": string
                  }
                  Update: {
                    "body"?: string,"name"?: string,"published_at"?: string | null,"tag_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"creci": string | null,"display_name": string | null,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"creci"?: string | null,"display_name"?: string | null,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"creci"?: string | null,"display_name"?: string | null,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"properties": {
                  Row: {
                    "area": number,"built_year": number,"city": string,"condo": number,"created_at": string,"deal": Database["public"]['Enums']["property_deal"],"description": (string)[],"details": NonNullable<Json>,"floor": number | null,"furnished": boolean,"id": string,"images": NonNullable<Json>,"iptu": number,"kind": Database["public"]['Enums']["property_kind"],"lat": number | null,"lng": number | null,"neighborhood": string,"owner_id": string,"parking": number,"pet_friendly": boolean,"postal_code": string,"price": number,"rooms": number,"slug": string,"state": string,"status": Database["public"]['Enums']["property_status"],"street": string,"subtitle": string,"suites": number,"title": string,"transit_distance_min": number,"transit_label": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": number,"built_year": number,"city": string,"condo"?: number,"created_at"?: string,"deal": Database["public"]['Enums']["property_deal"],"description": (string)[],"details"?: NonNullable<Json>,"floor"?: number | null,"furnished"?: boolean,"id"?: string,"images": NonNullable<Json>,"iptu"?: number,"kind": Database["public"]['Enums']["property_kind"],"lat"?: number | null,"lng"?: number | null,"neighborhood": string,"owner_id": string,"parking"?: number,"pet_friendly"?: boolean,"postal_code": string,"price": number,"rooms": number,"slug": string,"state": string,"status"?: Database["public"]['Enums']["property_status"],"street"?: string,"subtitle"?: string,"suites"?: number,"title": string,"transit_distance_min"?: number,"transit_label"?: string,"updated_at"?: string
                  }
                  Update: {
                    "area"?: number,"built_year"?: number,"city"?: string,"condo"?: number,"created_at"?: string,"deal"?: Database["public"]['Enums']["property_deal"],"description"?: (string)[],"details"?: NonNullable<Json>,"floor"?: number | null,"furnished"?: boolean,"id"?: string,"images"?: NonNullable<Json>,"iptu"?: number,"kind"?: Database["public"]['Enums']["property_kind"],"lat"?: number | null,"lng"?: number | null,"neighborhood"?: string,"owner_id"?: string,"parking"?: number,"pet_friendly"?: boolean,"postal_code"?: string,"price"?: number,"rooms"?: number,"slug"?: string,"state"?: string,"status"?: Database["public"]['Enums']["property_status"],"street"?: string,"subtitle"?: string,"suites"?: number,"title"?: string,"transit_distance_min"?: number,"transit_label"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "properties_owner_id_profiles_id_fk"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "delete_own_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"delete_viewer_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "property_deal": "rental"|"sale","property_kind": "apartment"|"studio"|"kitnet"|"house","property_status": "published"|"draft"|"paused"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "property_deal": ["rental", "sale"],"property_kind": ["apartment", "studio", "kitnet", "house"],"property_status": ["published", "draft", "paused"]
          }
        }
} as const
