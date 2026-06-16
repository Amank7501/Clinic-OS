import { ValidationException } from '../exceptions/domain.exception';

export abstract class BaseRepository {
  protected notDeleted() {
    return { deletedAt: null };
  }

  protected assertClinicId(clinicId: string) {
    if (!clinicId) {
      throw new ValidationException('SYSTEM_ERROR: clinicId is physically required for this repository boundary.');
    }
  }

  protected clinicScope(clinicId: string) {
    this.assertClinicId(clinicId);
    return {
      clinicId,
      ...this.notDeleted()
    };
  }

  protected clinicScopeHard(clinicId: string) {
    this.assertClinicId(clinicId);
    return {
      clinicId
    };
  }
}
