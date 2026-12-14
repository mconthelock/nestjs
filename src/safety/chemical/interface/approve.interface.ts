import { FormDto } from "src/webform/form/dto/form.dto";

export interface IdataUpdateForm extends FormDto {
    AMEC_SDS_ID: number | null;
    REVISION: string;
    LAYOUT_FILE: number;
    RECEIVED_SDS_DATE: Date;
    EFFECTIVE_DATE: Date;
}

export interface IdataRunRevision {
    USER_APPROVE: string;
    APPROVE_DATE: Date;
    REV: string;
    USER_CREATE?: string;
    USER_UPDATE?: string;
    UPDATE_DATE?: Date;
    OWNER?: string;
    OWNERCODE?: string;
    TYPE?: number;
}
