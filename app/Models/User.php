<?php

namespace App\Models;

use App\Mail\PasswordResetLink;
// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

#[Fillable(['name', 'email', 'phone', 'nik_perkemi', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, HasUuids, Notifiable, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'deleted_at' => 'datetime',
        ];
    }

    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new PasswordResetLink($token));
    }

    /**
     * Get the contingent associated with the user.
     */
    public function contingent(): HasOne
    {
        return $this->hasOne(Contingent::class);
    }

    /**
     * Get all contingents associated with the user across events.
     */
    public function contingents(): HasMany
    {
        return $this->hasMany(Contingent::class);
    }

    public function referee(): HasOne
    {
        return $this->hasOne(Referee::class);
    }

    public function accessibleEvents(): BelongsToMany
    {
        return $this->belongsToMany(Event::class)->withPivot('access_role')->withTimestamps();
    }

    public function responsibleEvents(): BelongsToMany
    {
        return $this->accessibleEvents()->wherePivot('access_role', Event::AccessRoleResponsible);
    }

    public function viewerEvents(): BelongsToMany
    {
        return $this->accessibleEvents()->wherePivot('access_role', Event::AccessRoleViewer);
    }
}
