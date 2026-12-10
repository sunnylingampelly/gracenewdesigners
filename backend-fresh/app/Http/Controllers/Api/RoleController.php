<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\AuditEvent;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RoleController extends Controller
{
    public function index()
    {
        return Role::withCount('users')->orderBy('name')->get();
    }

    public function show(Role $role)
    {
        return $role->load('users');
    }

    /** Create a custom role, e.g. "Store Manager", with the modules it may open. */
    public function store(Request $request)
    {
        $this->authorizeManage($request);

        $data = $request->validate([
            'display_name'  => 'required|string|max:100',
            'permissions'   => 'sometimes|array',
            'permissions.*' => 'string|max:50',
        ]);

        $name = Str::slug($data['display_name'], '_');
        if ($name === '' || $name === 'super_admin') {
            return response()->json(['message' => 'Please choose a different role name.', 'errors' => ['display_name' => ['Please choose a different role name.']]], 422);
        }
        if (Role::where('name', $name)->exists()) {
            return response()->json(['message' => 'A role with this name already exists.', 'errors' => ['display_name' => ['A role with this name already exists.']]], 422);
        }

        $role = Role::create([
            'name'         => $name,
            'display_name' => trim($data['display_name']),
            'permissions'  => array_values(array_unique($data['permissions'] ?? [])),
        ]);
        AuditEvent::log('user', 'create_role', $role, null, $request->user());

        return response()->json($role->loadCount('users'), 201);
    }

    public function update(Request $request, Role $role)
    {
        $this->authorizeManage($request);

        if ($role->name === 'super_admin') {
            return response()->json(['message' => 'Super admin role cannot be modified.'], 403);
        }

        $data = $request->validate([
            'display_name' => 'sometimes|string|max:100',
            'permissions'  => 'sometimes|array',
            'permissions.*'=> 'string',
        ]);

        $role->update($data);
        AuditEvent::log('user', 'update_role', $role, null, $request->user());

        return $role;
    }

    /** Delete a role that nobody is using. */
    public function destroy(Request $request, Role $role)
    {
        $this->authorizeManage($request);

        if ($role->name === 'super_admin') {
            return response()->json(['message' => 'Super admin role cannot be deleted.'], 403);
        }
        $inUse = $role->users()->count();
        if ($inUse > 0) {
            return response()->json(['message' => "This role is assigned to {$inUse} user(s). Move them to another role first."], 422);
        }

        AuditEvent::log('user', 'delete_role', $role, null, $request->user());
        $role->delete();

        return response()->json(['message' => 'Role deleted.']);
    }

    private function authorizeManage(Request $request): void
    {
        abort_unless($request->user()?->hasPermission('users'), 403, 'You do not have permission to manage roles.');
    }
}
